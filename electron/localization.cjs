const fs = require('node:fs/promises');
const path = require('node:path');
const catalogs = {
  en: require('../shared/locales/en.json'),
  es: require('../shared/locales/es.json'),
  pt: require('../shared/locales/pt.json'),
};
let language = 'en';
let writes = Promise.resolve();
const isLanguage = (value) => typeof value === 'string' && Object.hasOwn(catalogs, value);

function t(key) {
  return catalogs[language][key] ?? catalogs.en[key] ?? key;
}

async function loadLanguage(userData, systemLocale) {
  const base =
    typeof systemLocale === 'string'
      ? systemLocale.replace('_', '-').split('-')[0].toLowerCase()
      : '';
  language = isLanguage(base) ? base : 'en';
  try {
    const value = JSON.parse(await fs.readFile(path.join(userData, 'ui-language.json'), 'utf8'));
    if (isLanguage(value)) language = value;
  } catch {
    /* Keep the system-language default when no saved choice is available. */
  }
}

function setLanguage(value, userData) {
  if (!isLanguage(value)) throw new Error('Unsupported UI language.');
  language = value;
  const write = writes.then(async () => {
    await fs.mkdir(userData, { recursive: true });
    await fs.writeFile(path.join(userData, 'ui-language.json'), JSON.stringify(value), 'utf8');
  });
  writes = write.catch(() => {});
  return write;
}

module.exports = { t, loadLanguage, setLanguage, getLanguage: () => language };
