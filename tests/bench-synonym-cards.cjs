// Run from the repository root, after npm run generate:synonym-cards.
// Each mode starts with a cold JS module/data cache, not a cold OS file cache.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { performance } = require('node:perf_hooks');
const { statSync } = require('node:fs');
const { getWordEntry } = require('../lib/dictionary');
const { getSynonymCardDefinition } = require('../lib/synonym-card-definitions');
const words = ['huis', 'mooi', 'fiets', 'snel', 'gelukkig', 'goed', 'lopen', 'werken', 'klein', 'groot', 'boek', 'water'];

function previous(syn) {
  const t = getWordEntry(syn)?.dict?.s?.[0]?.d?.[0]?.t;
  return t ? (t.length > 80 ? t.slice(0, 77) + '…' : t) : null;
}
function measure(mode) {
  const lookup = mode === 'full' ? previous : getSynonymCardDefinition;
  const output = [];
  let cards = 0, cpuMs = 0, wallMs = 0;
  for (const word of words) {
    const synonyms = getWordEntry(word)?.synonyms;
    if (!synonyms?.length) continue;
    const start = performance.now(), cpu = process.cpuUsage();
    const texts = synonyms.map(lookup);
    const used = process.cpuUsage(cpu);
    wallMs += performance.now() - start;
    cpuMs += (used.user + used.system) / 1000;
    cards += texts.length;
    output.push([word, texts]);
  }
  return { pages: output.length, cards, digest: createHash('sha256').update(JSON.stringify(output)).digest('hex'),
    cpuMs: +cpuMs.toFixed(2), wallMs: +wallMs.toFixed(2) };
}
const mode = process.argv[2];
if (mode === 'full' || mode === 'compact') {
  console.log(JSON.stringify(measure(mode)));
} else {
  console.log('indexBytes:', statSync('generated/synonym-card-definitions.json').size);
  let expected;
  for (let i = 0; i < 3; i++) {
    for (const mode of (i % 2 ? ['compact', 'full'] : ['full', 'compact'])) {
      const r = JSON.parse(execFileSync(process.execPath, [__filename, mode], { encoding: 'utf8' }));
      assert.ok(r.cards > 0);
      expected ??= r.digest;
      assert.equal(r.digest, expected, 'ordered card text must match');
      console.log(i + 1, mode, r);
    }
  }
}
