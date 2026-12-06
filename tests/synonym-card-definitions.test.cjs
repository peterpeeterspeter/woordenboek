const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const test = require('node:test');
const { generate } = require('../scripts/generate-synonym-card-definitions');
const helperPath = require.resolve('../lib/synonym-card-definitions');
const letters = 'abcdefghijklmnopqrstuvwxyz';

function sandbox(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-syn-cards-'));
  const data = path.join(root, 'data');
  fs.mkdirSync(data);
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return data;
}

// A fresh module cache and cwd, like a cold server. Observe reads from import on
// to distinguish a cache miss in the index from a fallback to a full shard.
function lookup(data, words) {
  return JSON.parse(execFileSync(process.execPath, ['-e', `
    const fs = require('node:fs');
    const reads = [];
    const read = fs.readFileSync;
    fs.readFileSync = function (file, ...args) {
      if (String(file).endsWith('.json')) reads.push(require('node:path').relative(process.cwd(), file));
      return read.call(this, file, ...args);
    };
    const { getSynonymCardDefinition } = require(process.argv[1]);
    const texts = JSON.parse(process.argv[2]).map(getSynonymCardDefinition);
    console.log(JSON.stringify({ texts, reads }));
  `, helperPath, JSON.stringify(words)], { cwd: path.dirname(data), encoding: 'utf8' }));
}

const entry = (text) => ({ s: [{ d: [{ t: text }, { t: 'not the first gloss' }] }] });
const indexFile = 'generated/synonym-card-definitions.json';

test('target-only, exact first gloss and truncation; case, nulls and prototype misses', (t) => {
  const data = sandbox(t);
  const shards = {
    a: { a: { y: ['Kat', 'KAT', 'krat', 'kist', 'kan', 'constructor', 'Camel', 'leeg', null, ''] } },
    c: { Camel: entry('never looked up under this spelling') },
    k: { kat: entry('x'.repeat(80)), Kat: entry('wrong case'), krat: entry('y'.repeat(81)),
      kist: entry(' '), kan: entry(''), kaas: entry('not targeted') },
    l: { leeg: { s: [{}, { d: [{ t: 'not the first sense' }] }] } },
  };
  for (const l of letters) fs.writeFileSync(path.join(data, `${l}_dict.json`), JSON.stringify(shards[l] || {}));
  const root = path.dirname(data);
  const file = generate(root);
  const expected = { kat: 'x'.repeat(80), krat: 'y'.repeat(77) + '…', kist: ' ' };
  const first = fs.readFileSync(file, 'utf8');
  assert.deepEqual(JSON.parse(first), expected);
  assert.equal(fs.readFileSync(generate(root), 'utf8'), first);
  assert.deepEqual(lookup(data, [null, '', '../x', 'Één']), { texts: [null, null, null, null], reads: [] });
  assert.deepEqual(lookup(data, ['KAT', 'krat', 'kist', 'kan', 'kaas', 'constructor', 'Camel', 'leeg']), {
    texts: [expected.kat, expected.krat, ' ', null, null, null, null, null], reads: [indexFile],
  });

  // A source edit must also remove previously generated keys.
  fs.writeFileSync(path.join(data, 'a_dict.json'), '{}');
  assert.deepEqual(JSON.parse(fs.readFileSync(generate(root))), {});
});

test('bare direct CLI checkout uses only the target dict when the generated file is missing', (t) => {
  const data = sandbox(t);
  fs.writeFileSync(path.join(data, 'c_dict.json'), JSON.stringify({ code: entry('z'.repeat(81)) }));
  assert.deepEqual(lookup(data, ['Code', 'constructor']), {
    texts: ['z'.repeat(77) + '…', null], reads: [indexFile, 'data/c_dict.json'],
  });
});

test('real index matches the former card text for every actual synonym target', (t) => {
  const data = sandbox(t);
  const targets = new Set();
  const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const l of letters) {
    const file = path.resolve(__dirname, `../data/${l}_dict.json`);
    fs.symlinkSync(file, path.join(data, `${l}_dict.json`));
    for (const e of Object.values(read(file))) for (const syn of e?.y || []) targets.add(syn);
  }
  const index = read(generate(path.dirname(data)));
  const hits = new Set();
  let misses = 0;
  for (const l of letters) {
    const dict = read(path.join(data, `${l}_dict.json`));
    for (const syn of targets) {
      if (syn[0]?.toLowerCase() !== l) continue;
      // getWordEntry probes this exact normalized key; absent/list-only words have no gloss.
      const key = syn.toLowerCase();
      const text = dict[key]?.s?.[0]?.d?.[0]?.t;
      const expected = text ? (text.length > 80 ? text.slice(0, 77) + '…' : text) : null;
      assert.equal(Object.hasOwn(index, key) ? index[key] : null, expected, syn);
      if (expected === null) misses++; else hits.add(key);
    }
  }
  assert.ok(hits.size && misses);
  assert.equal(Object.keys(index).length, hits.size, 'no untargeted or unsupported key in the index');
  t.diagnostic(`${targets.size} distinct target spellings; ${hits.size} indexed keys; ${misses} valid-initial spellings without text`);
});
