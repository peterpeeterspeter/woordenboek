const fs = require('node:fs');
const path = require('node:path');
const { LETTERS } = require('../lib/dictionary');
const { synonymKey, cardText } = require('../lib/synonym-card-definitions');

// Two passes keep the full dictionary shards out of memory between letters.
function generate(root) {
  const readDict = (letter) => JSON.parse(fs.readFileSync(path.join(root, 'data', `${letter}_dict.json`), 'utf8'));
  const targets = new Map(LETTERS.map((letter) => [letter, new Set()]));
  for (const letter of LETTERS) {
    for (const entry of Object.values(readDict(letter))) {
      for (const synonym of entry?.y || []) {
        const key = synonymKey(synonym);
        if (key !== null) targets.get(key[0]).add(key);
      }
    }
  }

  const definitions = Object.create(null);
  for (const [letter, keys] of targets) {
    if (!keys.size) continue;
    const dict = readDict(letter);
    for (const key of [...keys].sort()) {
      // The full lookup probes a lowercased key, not a lowercased dictionary.
      const text = Object.hasOwn(dict, key) ? cardText(dict[key]) : null;
      if (text !== null) definitions[key] = text;
    }
  }

  const file = path.join(root, 'generated/synonym-card-definitions.json');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(tmp, JSON.stringify(definitions));
    fs.renameSync(tmp, file);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
  return file;
}

if (require.main === module) {
  const file = generate(path.resolve(__dirname, '..'));
  console.log(`Generated ${path.basename(file)} (${fs.statSync(file).size} bytes)`);
}
module.exports = { generate };
