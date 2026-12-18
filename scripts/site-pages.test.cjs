const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { renderPage, renderDictionaryPage, sitemap, pageUrl } = require('./site-pages.cjs');
const metadata = require('../shared/siteMetadata.json');
const dictionaryMetadata = require('../shared/dictionaryMetadata.json');
const template = fs.readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');

test('language pages contain translated static content and reciprocal SEO links', () => {
  for (const language of ['en', 'es', 'pt']) {
    const html = renderPage(template, language);
    const page = metadata.languages[language];
    assert.ok(html.includes(`lang="${language}" data-site-language="${language}"`));
    assert.ok(html.includes(page.heading));
    assert.ok(html.includes(page.description));
    assert.ok(html.includes(`<link rel="canonical" href="${pageUrl(language)}"`));
    assert.equal((html.match(/<title>/g) ?? []).length, 1);
    assert.ok(html.includes('sizes="96x96" href="./favicon-96x96.png"'));
    assert.ok(
      html.includes('rel="apple-touch-icon" sizes="180x180" href="./apple-touch-icon.png"'),
    );
    assert.ok(html.includes('name="apple-mobile-web-app-title" content="Kanso Notepad"'));
    assert.ok(html.includes('rel="manifest" href="./site.webmanifest"'));
    for (const alternate of ['en', 'es', 'pt', 'x-default']) {
      assert.ok(
        html.includes(
          `hreflang="${alternate}" href="${pageUrl(alternate === 'x-default' ? 'en' : alternate)}"`,
        ),
      );
    }
  }
});

test('generated pages share assets at root and work when deployed under a prefix', () => {
  for (const prefix of ['/', '/Kanso-Notepad/']) {
    for (const language of ['en', 'es', 'pt']) {
      const html = renderPage(template, language);
      const url = new URL(metadata.languages[language].path, `https://example.test${prefix}`);
      const base = new URL(/<base href="([^"]+)"/.exec(html)[1], url);
      assert.equal(base.pathname, prefix);
      assert.equal(
        new URL('./vendor/hechima/hechima-worker.js', base).pathname,
        `${prefix}vendor/hechima/hechima-worker.js`,
      );
      // Re-rendering a built English entry does not duplicate metadata or loading content.
      const again = renderPage(renderPage(template, 'en'), language);
      assert.equal((again.match(/<title>/g) ?? []).length, 1);
      assert.equal((again.match(/<h1>/g) ?? []).length, 1);
    }
  }
});

test('sitemap contains the localized Notepad and Dictionary URLs', () => {
  assert.deepEqual(
    [...sitemap().matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]),
    [
      'https://kanso.com.ar/',
      'https://kanso.com.ar/es/',
      'https://kanso.com.ar/pt/',
      'https://kanso.com.ar/mydictionary/',
      'https://kanso.com.ar/mydictionary/es/',
      'https://kanso.com.ar/mydictionary/pt/',
    ],
  );
});

test('MyDictionary entry pages share root assets and retain their own localized URLs', () => {
  for (const language of ['en', 'es', 'pt']) {
    const pagePath = `mydictionary/${metadata.languages[language].path}`;
    const html = renderDictionaryPage(renderPage(template, 'en'), language);
    const url = new URL(pagePath, metadata.url);
    const base = new URL(/<base href="([^"]+)"/.exec(html)[1], url);
    assert.equal(base.href, metadata.url);
    assert.ok(html.includes(`<link rel="canonical" href="${url.href}"`));
    const page = dictionaryMetadata.languages[language];
    assert.ok(html.includes(`<title>${page.title}</title>`));
    assert.ok(html.includes(`<meta name="description" content="${page.description}"`));
    assert.ok(html.includes(`<meta property="og:title" content="${page.title}"`));
    assert.ok(html.includes(`<meta property="og:description" content="${page.description}"`));
    assert.ok(html.includes(`<meta name="twitter:title" content="${page.title}"`));
    assert.ok(html.includes(`<meta name="twitter:description" content="${page.description}"`));
    assert.ok(html.includes(`<meta property="og:url" content="${url.href}"`));
    assert.ok(
      html.includes(`<meta property="og:image" content="${dictionaryMetadata.shareImage}"`),
    );
    assert.ok(!html.includes(metadata.shareImage));
    assert.ok(html.includes(`<h1>${page.heading}</h1>`));
    assert.ok(html.includes(page.intro));
    assert.ok(html.includes('name="apple-mobile-web-app-title" content="Kanso Dictionary"'));
    assert.ok(html.includes('href="./dictionary.webmanifest"'));
    assert.ok(html.includes(`hreflang="x-default" href="${dictionaryMetadata.url}"`));
    for (const expression of [
      /<title>/g,
      /name="description"/g,
      /property="og:title"/g,
      /name="twitter:title"/g,
      /rel="canonical"/g,
      /<h1>/g,
    ])
      assert.equal((html.match(expression) ?? []).length, 1);
    for (const prefix of ['/', '/Kanso-Notepad/']) {
      const hosted = new URL(pagePath, `https://example.test${prefix}`);
      const assetBase = new URL(/<base href="([^"]+)"/.exec(html)[1], hosted);
      assert.equal(assetBase.pathname, prefix);
      assert.equal(
        new URL('./dictionary.webmanifest', assetBase).pathname,
        `${prefix}dictionary.webmanifest`,
      );
    }
    assert.ok(!html.includes('About Kanso Notepad'));
    for (const code of ['en', 'es', 'pt']) {
      const alternate = new URL(`mydictionary/${metadata.languages[code].path}`, metadata.url);
      assert.ok(html.includes(`hreflang="${code}" href="${alternate.href}"`));
    }
  }
});

test('dictionary copy stays concise and focuses on the approved core features', () => {
  for (const page of Object.values(dictionaryMetadata.languages)) {
    assert.ok(page.title.length < 60);
    assert.ok(page.description.length < 160);
    assert.ok(!/source|fuente|fonte|kanji/i.test(page.description));
  }
  const manifest = JSON.parse(
    fs.readFileSync(
      require('node:path').join(__dirname, '../public/dictionary.webmanifest'),
      'utf8',
    ),
  );
  assert.equal(manifest.name, 'Kanso Dictionary');
  assert.equal(manifest.start_url, './mydictionary/');
});
