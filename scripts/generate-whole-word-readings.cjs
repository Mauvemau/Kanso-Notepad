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

async function main() {
  const response = await fetch(source);
  if (!response.ok) throw new Error('JMdict download failed: ' + response.status);
  const compressed = Buffer.from(await response.arrayBuffer());
  const xml = gunzipSync(compressed).toString('utf8');
  const entries = {};
  // Extract only the explicit gikun reading annotations, respecting spelling restrictions.
  // No definitions, dictionary-wide classification guesses, or external XML entities are used.
  for (const entry of elements(xml, 'entry')) {
    const spellings = elements(entry, 'keb').map(decode);
    for (const reading of elements(entry, 'r_ele')) {
      if (!/<re_inf>\s*&gikun;\s*<\/re_inf>/.test(reading) || reading.includes('<re_nokanji'))
        continue;
      const text = elements(reading, 'reb')[0];
      if (!text) continue;
      const restrictions = elements(reading, 're_restr').map(decode);
      for (const spelling of restrictions.length ? restrictions : spellings) {
        entries[spelling] ??= [];
        if (!entries[spelling].includes(decode(text))) entries[spelling].push(decode(text));
      }
    }
  }
  const result = {
    source,
    copyright: 'JMdict © Electronic Dictionary Research and Development Group',
    license: 'https://creativecommons.org/licenses/by-sa/4.0/',
    sourceSha256: createHash('sha256').update(compressed).digest('hex'),
    generatedAt: new Date().toISOString(),
    entries,
  };
  await fs.writeFile(
    path.join(__dirname, '../public/dictionary/whole-word-readings.json'),
    JSON.stringify(result),
  );
  console.log(
    'Wrote ' + Object.keys(entries).length + ' spellings with attested whole-word readings.',
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
