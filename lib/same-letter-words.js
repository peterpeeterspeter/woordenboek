// getWordList returns shared, read-only arrays. Let their cached hashes expire
// with the parsed JSON rather than retaining every letter for the process lifetime.
const hashesByList = new WeakMap();
const LIMIT = 10;

function wordHash(word) {
  let sum = 0;
  // Like [...word], iterate code points, but count only their first UTF-16 unit.
  for (const ch of word) sum += ch.charCodeAt(0);
  return sum;
}

function pickSameLetterWords(words, displayWord) {
  let hashes = hashesByList.get(words);
  if (!hashes) {
    hashes = Float64Array.from(words, wordHash);
    hashesByList.set(words, hashes);
  }

  const hash = wordHash(displayWord);
  const excluded = displayWord.toLowerCase();
  const best = [];
  for (let i = 0; i < words.length; i++) {
    const score = (hashes[i] * hash) % 1000;
    // A later tie cannot displace the last pick in the original stable sort.
    if (best.length === LIMIT && score >= best[LIMIT - 1].score) continue;
    const word = words[i];
    if (word.toLowerCase() === excluded) continue;

    if (best.length === LIMIT) best.pop();
    let at = best.length;
    while (at > 0 && score < best[at - 1].score) at--;
    best.splice(at, 0, { word, score });
  }
  return best.map(pick => pick.word);
}

module.exports = { pickSameLetterWords };
