const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { renderPage, sitemap, pageUrl } = require('./site-pages.cjs');
const metadata = require('../shared/siteMetadata.json');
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

test('sitemap contains exactly the three published language URLs', () => {
  assert.deepEqual(
    [...sitemap().matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]),
    ['https://kanso.com.ar/', 'https://kanso.com.ar/es/', 'https://kanso.com.ar/pt/'],
  );
});
