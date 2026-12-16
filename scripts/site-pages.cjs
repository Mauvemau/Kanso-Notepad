const fs = require('node:fs/promises');
const path = require('node:path');
const metadata = require('../shared/siteMetadata.json');
const about = require('../shared/about.json');

const escape = (value) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
const pageUrl = (language) => new URL(metadata.languages[language].path, metadata.url).href;

/** Render tiny language entry pages; all of them reference the same bundled assets. */
function renderPage(template, language) {
  const page = metadata.languages[language];
  const info = about[language];
  const alternates = Object.keys(metadata.languages).map(
    (code) => `<link rel="alternate" hreflang="${code}" href="${pageUrl(code)}" />`,
  );
  const head = [
    `<base href="${language === 'en' ? './' : '../'}" />`,
    `<title>${escape(page.title)}</title>`,
    `<meta name="description" content="${escape(page.description)}" />`,
    '<meta property="og:type" content="website" />',
    '<meta property="og:site_name" content="Kanso Notepad" />',
    `<meta property="og:title" content="${escape(page.title)}" />`,
    `<meta property="og:description" content="${escape(page.description)}" />`,
    `<meta property="og:url" content="${pageUrl(language)}" />`,
    `<meta property="og:image" content="${metadata.shareImage}" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    `<meta property="og:locale" content="${page.locale}" />`,
    ...Object.values(metadata.languages)
      .filter((other) => other !== page)
      .map((other) => `<meta property="og:locale:alternate" content="${other.locale}" />`),
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${escape(page.title)}" />`,
    `<meta name="twitter:description" content="${escape(page.description)}" />`,
    `<meta name="twitter:image" content="${metadata.shareImage}" />`,
    `<link rel="canonical" href="${pageUrl(language)}" />`,
    ...alternates,
    `<link rel="alternate" hreflang="x-default" href="${pageUrl('en')}" />`,
  ].join('\n    ');
  // This is visible loading/no-JavaScript content, replaced by the localized editor.
  const loading = {
    en: 'Opening your notepad…',
    es: 'Abriendo tu bloc de notas…',
    pt: 'Abrindo seu bloco de notas…',
  };
  const content = `<main class="site-loading-card">
    <div class="site-loading-brand"><img src="./favicon.svg" alt="" width="42" height="42" /><span>Kanso Notepad</span></div>
    <h1>${escape(page.heading)}</h1><p>${escape(page.description)}</p>
    <p class="site-loading-status" role="status"><span class="site-loading-spinner" aria-hidden="true"></span>${loading[language]}</p>
    <nav aria-label="${page.languageLabel}"><a href="./" lang="en">English</a> · <a href="./es/" lang="es">Español</a> · <a href="./pt/" lang="pt">Português</a></nav>
    <details class="site-about">
      <summary>${escape(info.title)}</summary>
      <p>${escape(info.intro)}</p>
      ${info.sections.map((section) => `<section><h2>${escape(section.title)}</h2><p>${escape(section.text)}</p></section>`).join('\n      ')}
      <p><a href="https://github.com/Mauvemau/Kanso-Notepad" target="_blank" rel="noopener noreferrer">${escape(info.repository)}</a></p>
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
    );
}

function sitemap() {
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    Object.keys(metadata.languages)
      .map((code) => `  <url><loc>${pageUrl(code)}</loc></url>`)
      .join('\n') +
    '\n</urlset>\n'
  );
}

function renderDictionaryPage(template, language) {
  const prefix = 'mydictionary/';
  let html = renderPage(template, language);
  for (const code of Object.keys(metadata.languages)) {
    html = html.replaceAll(
      `href="${pageUrl(code)}"`,
      `href="${new URL(prefix + metadata.languages[code].path, metadata.url).href}"`,
    );
  }
  html = html.replace(
    /<base href="[^"]*" \/>/,
    `<base href="${language === 'en' ? '../' : '../../'}" />`,
  );
  html = html.replace(/<title>.*?<\/title>/, '<title>Kanso MyDictionary</title>');
  html = html.replace(
    /<meta (?:name="(?:description|twitter:[^"]*)"|property="og:[^"]*")[^>]*>/g,
    '',
  );
  return html.replace(
    /(<!-- kanso:content:start -->)[\s\S]*?(<!-- kanso:content:end -->)/,
    '$1<main class="site-loading-card"><div class="site-loading-brand">Kanso MyDictionary</div><p class="site-loading-status"><span class="site-loading-spinner" aria-hidden="true"></span></p></main>$2',
  );
}

/** Vite uses this for development and production, including the shipping workflow. */
function sitePagesPlugin() {
  let output;
  return {
    name: 'kanso-language-pages',
    configResolved(config) {
      if (config.command === 'build') output = path.resolve(config.root, config.build.outDir);
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html, context) {
        const requestedPath = (context.originalUrl ?? context.path).split('?')[0];
        const dictionary = /\/mydictionary(?:\/(es|pt))?\/?(?:index\.html)?$/.exec(requestedPath);
        if (dictionary) return renderDictionaryPage(html, dictionary[1] ?? 'en');
        const language =
          /\/(es|pt)\/?(?:index\.html)?(?:\?|$)/.exec(context.originalUrl ?? context.path)?.[1] ??
          'en';
        return renderPage(html, language);
      },
    },
    async closeBundle() {
      // configureServer does not write an output directory.
      if (!output) return;
      const template = await fs.readFile(path.join(output, 'index.html'), 'utf8');
      for (const language of ['es', 'pt']) {
        await fs.mkdir(path.join(output, language), { recursive: true });
        await fs.writeFile(
          path.join(output, language, 'index.html'),
          renderPage(template, language),
        );
      }
      for (const language of ['en', 'es', 'pt']) {
        const directory = path.join(output, 'mydictionary', metadata.languages[language].path);
        await fs.mkdir(directory, { recursive: true });
        await fs.writeFile(
          path.join(directory, 'index.html'),
          renderDictionaryPage(template, language),
        );
      }
      await fs.writeFile(path.join(output, 'sitemap.xml'), sitemap());
      await fs.writeFile(
        path.join(output, 'robots.txt'),
        `User-agent: *\nAllow: /\n\nSitemap: ${new URL('sitemap.xml', metadata.url).href}\n`,
      );
    },
  };
}

module.exports = { renderPage, renderDictionaryPage, sitemap, pageUrl, sitePagesPlugin };
