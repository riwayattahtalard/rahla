import test from 'node:test';
import assert from 'node:assert/strict';
import { translations } from '../locales/index.js';

const LANGS = ['en', 'fr', 'ar'];
const vars = (text) => [...String(text).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

test('every language has the same keys', () => {
  const en = Object.keys(translations.en);
  for (const lang of LANGS.slice(1)) {
    const keys = new Set(Object.keys(translations[lang]));
    assert.deepEqual(en.filter((k) => !keys.has(k)), [], `missing in ${lang}`);
    assert.deepEqual([...keys].filter((k) => !(k in translations.en)), [], `only in ${lang}`);
  }
});

// Empty on purpose: the note only concerns French readers; in Arabic the
// hadith is already shown in its original text.
const MAY_BE_EMPTY = new Set(['en.tafsir_fr_note', 'ar.tafsir_fr_note', 'ar.names_hadith']);

test('no empty string', () => {
  for (const lang of LANGS) {
    const empty = Object.entries(translations[lang])
      .filter(([k, v]) => typeof v !== 'string' || (!v.trim() && !MAY_BE_EMPTY.has(`${lang}.${k}`)));
    assert.deepEqual(empty.map(([k]) => k), [], `empty in ${lang}`);
  }
});

test('the {placeholders} match across languages', () => {
  for (const [key, text] of Object.entries(translations.en)) {
    for (const lang of LANGS.slice(1)) {
      assert.deepEqual(vars(translations[lang][key]), vars(text), `${lang}.${key}`);
    }
  }
});
