const fs = require('node:fs/promises');
const path = require('node:path');
const { gunzipSync } = require('node:zlib');
const { createHash } = require('node:crypto');

const source = 'https://www.edrdg.org/pub/Nihongo/JMdict_e.gz';
const decode = (value) =>
  value.replace(
    /&(?:amp|lt|gt|quot|apos);/g,
    (entity) => ({ '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" })[entity],
  );
const elements = (xml, name) =>
  [...xml.matchAll(new RegExp('<' + name + '>([\\s\\S]*?)</' + name + '>', 'g'))].map(
    (match) => match[1],
  );

/** Extract spelling/reading relationships only; never expand external XML entities. */
function extractReadings(xml) {
  const recognized = Object.create(null);
  const wholeWords = Object.create(null);
  const add = (index, spelling, reading) => {
    index[spelling] ??= [];
    if (!index[spelling].includes(reading)) index[spelling].push(reading);
  };
  for (const entry of elements(xml, 'entry')) {
    const spellings = elements(entry, 'keb').map(decode);
    for (const reading of elements(entry, 'r_ele')) {
      const text = elements(reading, 'reb')[0];
      if (!text) continue;
      const value = decode(text);
      // Kana-only spellings are also legitimate vocabulary entries.
      add(recognized, value, value);
      if (reading.includes('<re_nokanji')) continue;
      const restrictions = elements(reading, 're_restr').map(decode);
      const allowed = restrictions.length
        ? spellings.filter((item) => restrictions.includes(item))
        : spellings;
      for (const spelling of allowed) {
        add(recognized, spelling, value);
        if (/<re_inf>\s*&gikun;\s*<\/re_inf>/.test(reading)) add(wholeWords, spelling, value);
      }
    }
  }
  return { recognized, wholeWords };
}

async function main() {
  // An optional local copy makes regeneration reproducible without another download.
  let compressed;
  if (process.argv[2]) compressed = await fs.readFile(process.argv[2]);
  else {
    const response = await fetch(source);
    if (!response.ok) throw new Error('JMdict download failed: ' + response.status);
    compressed = Buffer.from(await response.arrayBuffer());
  }
  const { recognized, wholeWords } = extractReadings(gunzipSync(compressed).toString('utf8'));
  const metadata = {
    source,
    copyright: 'JMdict © Electronic Dictionary Research and Development Group',
    license: 'https://creativecommons.org/licenses/by-sa/4.0/',
    sourceSha256: createHash('sha256').update(compressed).digest('hex'),
    generatedAt: new Date().toISOString(),
  };
  const directory = path.join(__dirname, '../public/dictionary');
  await fs.writeFile(
    path.join(directory, 'whole-word-readings.json'),
    JSON.stringify({ ...metadata, entries: wholeWords }),
  );
  const shards = Array.from({ length: 64 }, () => Object.create(null));
  for (const [spelling, readings] of Object.entries(recognized)) {
    shards[spelling.codePointAt(0) % 64][spelling] = readings;
  }
  await fs.mkdir(path.join(directory, 'vocabulary-readings'), { recursive: true });
  await Promise.all(
    shards.map((entries, index) =>
      fs.writeFile(
        path.join(directory, 'vocabulary-readings', index.toString(16).padStart(2, '0') + '.json'),
        JSON.stringify({ ...metadata, entries }),
      ),
    ),
  );
  console.log(
    'Wrote whole-word readings and 64 vocabulary-reading shards (' +
      Object.keys(recognized).length +
      ' spellings).',
  );
}

module.exports = { extractReadings };
if (require.main === module)
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
