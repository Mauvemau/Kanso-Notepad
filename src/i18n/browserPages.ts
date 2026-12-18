import metadata from '../../shared/siteMetadata.json';
import dictionaryMetadata from '../../shared/dictionaryMetadata.json';
import type { Language } from './preference';

type BrowserSiteMetadata = {
  name?: string;
  url: string;
  shareImage: string;
  shareImageWidth?: number;
  shareImageHeight?: number;
  twitterCard?: string;
  languages: Record<
    Language,
    { path: string; locale: string; title: string; description: string; imageAlt?: string }
  >;
};

/** Resolve against the frozen asset base, so nested URLs also work on subpath hosts. */
export function browserLanguageUrl(language: Language, base = document.baseURI): URL {
  if (isDictionaryPath(location.pathname)) {
    return new URL(`mydictionary/${language === 'en' ? '' : `${language}/`}`, base);
  }
  return new URL(metadata.languages[language].path || './', base);
}

export function isDictionaryPath(pathname: string): boolean {
  return /\/mydictionary(?:\/(?:es|pt))?\/?(?:index\.html)?$/.test(pathname);
}

export function browserPageLanguage(pathname: string, basePath: string): Language | null {
  const relative = pathname.startsWith(basePath) ? pathname.slice(basePath.length) : null;
  if (relative === null) return null;
  if (/^mydictionary(?:\/(?:index\.html)?)?$/.test(relative)) return 'en';
  const dictionaryLanguage = /^mydictionary\/(es|pt)(?:\/|\/index\.html)?$/.exec(relative);
  if (dictionaryLanguage) return dictionaryLanguage[1] as Language;
  if (relative === '' || relative === 'index.html') return 'en';
  if (/^es(?:\/|\/index\.html)?$/.test(relative)) return 'es';
  if (/^pt(?:\/|\/index\.html)?$/.test(relative)) return 'pt';
  return null;
}

export function updateBrowserMetadata(language: Language) {
  const site: BrowserSiteMetadata = isDictionaryPath(location.pathname)
    ? dictionaryMetadata
    : metadata;
  const page = site.languages[language];
  const name = site.name ?? 'Kanso Notepad';
  document.title = page.title;
  document.documentElement.dataset.siteLanguage = language;
  const values: Record<string, string> = {
    'meta[name="description"]': page.description,
    'meta[property="og:title"]': page.title,
    'meta[property="og:description"]': page.description,
    'meta[property="og:locale"]': page.locale,
    'meta[property="og:site_name"]': name,
    'meta[property="og:url"]': new URL(page.path, site.url).href,
    'meta[property="og:image"]': site.shareImage,
    'meta[property="og:image:width"]': String(site.shareImageWidth ?? 1200),
    'meta[property="og:image:height"]': String(site.shareImageHeight ?? 630),
    'meta[name="twitter:card"]': site.twitterCard ?? 'summary_large_image',
    'meta[name="twitter:title"]': page.title,
    'meta[name="twitter:description"]': page.description,
    'meta[name="twitter:image"]': site.shareImage,
    'meta[name="apple-mobile-web-app-title"]': name,
  };
  if (page.imageAlt) {
    values['meta[property="og:image:alt"]'] = page.imageAlt;
    values['meta[name="twitter:image:alt"]'] = page.imageAlt;
  }
  for (const [selector, content] of Object.entries(values)) {
    document.querySelector(selector)?.setAttribute('content', content);
  }
  document
    .querySelector('link[rel="canonical"]')
    ?.setAttribute('href', new URL(page.path, site.url).href);
  document
    .querySelectorAll('meta[property="og:locale:alternate"]')
    .forEach((node) => node.remove());
  for (const [code, alternate] of Object.entries(site.languages)) {
    if (code === language) continue;
    const tag = document.createElement('meta');
    tag.setAttribute('property', 'og:locale:alternate');
    tag.content = alternate.locale;
    document.head.append(tag);
  }
}
