import { test } from 'node:test';
import assert from 'node:assert/strict';
import { speechLanguage, hasVoiceFor, readingWasReal } from '../speech.js';

test('bare language codes, which Android understands', () => {
  assert.equal(speechLanguage('ar'), 'ar');
  assert.equal(speechLanguage('fr'), 'fr');
  assert.equal(speechLanguage('en'), 'en');
  assert.equal(speechLanguage('ur'), 'en');
});

test('a voice for the language is found whatever the region', () => {
  const voices = [{ language: 'en-US' }, { language: 'fr_FR' }, { language: 'ar-SA' }];
  assert.equal(hasVoiceFor(voices, 'ar'), true);
  assert.equal(hasVoiceFor([{ language: 'en-US' }, { language: 'fr-FR' }], 'ar'), false);
  assert.equal(hasVoiceFor([], 'ar'), null);
  assert.equal(hasVoiceFor(undefined, 'ar'), null);
});

test('a reading that ends at once skipped the text', () => {
  assert.equal(readingWasReal(300, 800), false); // 800 chars "read" in 0.3 s
  assert.equal(readingWasReal(40000, 800), true);
  assert.equal(readingWasReal(3500, 2000), true); // capped: 3 s is always enough to be real
  assert.equal(readingWasReal(1500, 30), true); // a short title
});
