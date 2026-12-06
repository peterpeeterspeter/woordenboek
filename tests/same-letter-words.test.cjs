const test = require('node:test');
const assert = require('node:assert/strict');
const { pickSameLetterWords } = require('../lib/same-letter-words');

// Reference: the original filter, stable sort and slice from the betekenis page.
function originalPick(words, displayWord) {
  const hash = word => [...word].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  const seed = hash(displayWord);
  return words.filter(w => w.toLowerCase() !== displayWord.toLowerCase())
    .sort((a, b) => ((hash(a) * seed) % 1000) - ((hash(b) * seed) % 1000))
    .slice(0, 10);
}

test('short lists, case-insensitive exclusion and duplicate candidates', () => {
  for (const list of [[], ['IJZER'], ['ijzer', 'IJs', 'IJZER', 'ijs', 'IJs', 'ijzer']]) {
    const words = Object.freeze(list);
    for (const seed of ['IJzer', 'IJs', 'ijsvrij']) {
      assert.deepEqual(pickSameLetterWords(words, seed), originalPick(words, seed));
    }
  }
});

test('ties crossing the cutoff keep input order, including after a better late pick', () => {
  const candidates = Array.from({ length: 14 }, (_, i) => String.fromCharCode(101 + 10 * i));
  // Seed 'd' scores all candidates 100, while 'n' scores 0. Exclude 'D' and 'd'.
  const words = Object.freeze(['D', ...candidates, 'd', 'n']);
  const reversed = Object.freeze([...words].reverse());
  for (const list of [words, reversed, words]) {
    assert.deepEqual(pickSameLetterWords(list, 'd'), originalPick(list, 'd'));
  }
});

test('hashes use original case and first UTF-16 unit of each code point', () => {
  const words = Object.freeze(['a😀', 'A🪶', 'a𐐨', 'a𐐀', 'aé', 'ae\u0301', 'a🤖', 'a🫠', 'a', 'A', 'ab', 'aB', 'aë', 'aÎ', 'aï']);
  for (const seed of ['A𐐀', 'aé', 'a😀', 'a🪶', 'A𐐀']) {
    assert.deepEqual(pickSameLetterWords(words, seed), originalPick(words, seed));
  }
});

for (const letter of ['b', 's', 'q']) {
  test(`original ordering on fixed samples from data/${letter}.json`, () => {
    const words = require(`../data/${letter}.json`);
    assert.ok(words.length > 10);
    for (const i of [0, Math.floor(words.length / 2), words.length - 1]) {
      const seed = words[i];
      assert.deepEqual(pickSameLetterWords(words, seed), originalPick(words, seed), seed);
    }
  });
}
