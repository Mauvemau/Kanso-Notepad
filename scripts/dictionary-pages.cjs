const metadata = require('../shared/dictionaryMetadata.json');
const { escape, renderMetadataHead } = require('./page-metadata.cjs');

function renderDictionaryPage(template, language) {
  const page = metadata.languages[language];
  const head = renderMetadataHead(metadata, language, language === 'en' ? '../' : '../../');
  const content = `<main class="site-loading-card">
   <div class="site-loading-brand"><img src="./favicon.svg" alt="" width="42" height="42" /><span>Kanso Dictionary</span></div>
   <h1>${escape(page.heading)}</h1><p>${escape(page.description)}</p>
   <p class="site-loading-status" role="status"><span class="site-loading-spinner" aria-hidden="true"></span>${escape(page.loading)}</p>
   <noscript><p>${escape(page.noScript)}</p></noscript>
   <nav aria-label="${page.languageLabel}"><a href="./mydictionary/" lang="en">English</a> · <a href="./mydictionary/es/" lang="es">Español</a> · <a href="./mydictionary/pt/" lang="pt">Português</a></nav>
   <details class="site-about"><summary>${escape(page.aboutTitle)}</summary><p>${escape(page.intro)}</p>
     ${page.sections.map((section) => `<section><h2>${escape(section.title)}</h2><p>${escape(section.text)}</p></section>`).join('\n')}
   </details>
 </main>`;
  return template
    .replace(
      /<html\b[^>]*>/,
      `<html lang="${language}" data-site-language="${language}" class="site-booting">`,
    )
    .replace(
      /(<!-- kanso:metadata:start -->)[\s\S]*?(<!-- kanso:metadata:end -->)/,
      (_, start, end) => `${start}\n    ${head}\n    ${end}`,
    )
    .replace(
      /(<!-- kanso:content:start -->)[\s\S]*?(<!-- kanso:content:end -->)/,
      (_, start, end) => `${start}${content}${end}`,
    )
    .replace(
      /(<meta name="apple-mobile-web-app-title" content=")[^"]*("\s*\/?>)/,
      '$1Kanso Dictionary$2',
    )
    .replace(/(<link rel="manifest" href=")[^"]*("\s*\/?>)/, '$1./dictionary.webmanifest$2');
}
module.exports = { renderDictionaryPage };
