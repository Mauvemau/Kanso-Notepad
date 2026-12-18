const escape = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
const languageUrl = (metadata, language) =>
  new URL(metadata.languages[language].path, metadata.url).href;

/** Shared head markup keeps search, social previews and language alternatives in sync. */
function renderMetadataHead(metadata, language, base) {
  const page = metadata.languages[language];
  return [
    `<base href="${escape(base)}" />`,
    `<title>${escape(page.title)}</title>`,
    `<meta name="description" content="${escape(page.description)}" />`,
    '<meta property="og:type" content="website" />',
    `<meta property="og:site_name" content="${escape(metadata.name ?? 'Kanso Notepad')}" />`,
    `<meta property="og:title" content="${escape(page.title)}" />`,
    `<meta property="og:description" content="${escape(page.description)}" />`,
    `<meta property="og:url" content="${languageUrl(metadata, language)}" />`,
    `<meta property="og:image" content="${metadata.shareImage}" />`,
    `<meta property="og:image:width" content="${metadata.shareImageWidth ?? 1200}" />`,
    `<meta property="og:image:height" content="${metadata.shareImageHeight ?? 630}" />`,
    ...(page.imageAlt
      ? [`<meta property="og:image:alt" content="${escape(page.imageAlt)}" />`]
      : []),
    `<meta property="og:locale" content="${page.locale}" />`,
    ...Object.entries(metadata.languages)
      .filter(([code]) => code !== language)
      .map(
        ([, alternate]) => `<meta property="og:locale:alternate" content="${alternate.locale}" />`,
      ),
    `<meta name="twitter:card" content="${metadata.twitterCard ?? 'summary_large_image'}" />`,
    `<meta name="twitter:title" content="${escape(page.title)}" />`,
    `<meta name="twitter:description" content="${escape(page.description)}" />`,
    `<meta name="twitter:image" content="${metadata.shareImage}" />`,
    ...(page.imageAlt
      ? [`<meta name="twitter:image:alt" content="${escape(page.imageAlt)}" />`]
      : []),
    `<link rel="canonical" href="${languageUrl(metadata, language)}" />`,
    ...Object.keys(metadata.languages).map(
      (code) => `<link rel="alternate" hreflang="${code}" href="${languageUrl(metadata, code)}" />`,
    ),
    `<link rel="alternate" hreflang="x-default" href="${languageUrl(metadata, 'en')}" />`,
  ].join('\n    ');
}
module.exports = { escape, languageUrl, renderMetadataHead };
