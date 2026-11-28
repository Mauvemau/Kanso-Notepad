import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectLanguage, initialBrowserLanguage } from './preference.ts';

test('regional browser languages match supported UI languages', () => {
  for (const locale of ['es-AR', 'es-MX', 'ES_es']) assert.equal(detectLanguage(locale), 'es');
  for (const locale of ['pt-BR', 'pt-PT']) assert.equal(detectLanguage(locale), 'pt');
  assert.equal(detectLanguage('en-GB'), 'en');
});

test('unsupported or missing browser language falls back to English', () => {
  for (const locale of ['ja-JP', 'fr-FR', '', undefined])
    assert.equal(detectLanguage(locale), 'en');
});

test('a user-selected language takes precedence over detection', () => {
  assert.equal(initialBrowserLanguage('es-AR', 'pt'), 'pt');
  assert.equal(initialBrowserLanguage('pt-BR', 'en'), 'en');
  assert.equal(initialBrowserLanguage('es-AR', 'unsupported'), 'es');
});
