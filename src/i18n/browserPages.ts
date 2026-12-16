import metadata from '../../shared/siteMetadata.json';
import type { Language } from './preference';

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
  const page = metadata.languages[language];
  if (isDictionaryPath(location.pathname)) {
    document.title = 'Kanso MyDictionary';
    document.documentElement.dataset.siteLanguage = language;
    return;
  }
  document.title = page.title;
  document.documentElement.dataset.siteLanguage = language;
  const values: Record<string, string> = {
    'meta[name="description"]': page.description,
    'meta[property="og:title"]': page.title,
    'meta[property="og:description"]': page.description,
    'meta[property="og:locale"]': page.locale,
    'meta[property="og:url"]': new URL(page.path, metadata.url).href,
    'meta[property="og:image"]': metadata.shareImage,
    'meta[name="twitter:title"]': page.title,
    'meta[name="twitter:description"]': page.description,
    'meta[name="twitter:image"]': metadata.shareImage,
  };
  for (const [selector, content] of Object.entries(values)) {
    document.querySelector(selector)?.setAttribute('content', content);
  }
  document
    .querySelector('link[rel="canonical"]')
    ?.setAttribute('href', new URL(page.path, metadata.url).href);
  document
    .querySelectorAll('meta[property="og:locale:alternate"]')
    .forEach((node) => node.remove());
  for (const [code, alternate] of Object.entries(metadata.languages)) {
    if (code === language) continue;
    const tag = document.createElement('meta');
    tag.setAttribute('property', 'og:locale:alternate');
    tag.content = alternate.locale;
    document.head.append(tag);
  }
}
