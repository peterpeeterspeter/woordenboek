const fs = require('node:fs');
const path = require('node:path');
const { LETTERS, getDictData } = require('./dictionary');

// Mirror getWordEntry: validate the initial letter before lowercasing the key.
function synonymKey(word) {
  return typeof word === 'string' && LETTERS.includes(word[0]?.toLowerCase())
    ? word.toLowerCase() : null;
}

function cardText(entry) {
  const text = entry?.s?.[0]?.d?.[0]?.t;
  if (typeof text !== 'string' || !text) return null;
  return text.length > 80 ? text.slice(0, 77) + '…' : text;
}

let definitions; // Undefined until the first valid card, null on a bare checkout.
function getSynonymCardDefinition(word) {
  const key = synonymKey(word);
  if (key === null) return null;
  if (definitions === undefined) {
    try {
      // Keep the path literal so Next's file tracer includes the generated asset.
      definitions = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'generated/synonym-card-definitions.json'), 'utf8'));
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      definitions = null;
    }
  }
  if (definitions !== null) return Object.hasOwn(definitions, key) ? definitions[key] : null;

  // Direct `next dev/build` can bypass the npm generation hooks. Preserve the
  // text on a clean checkout without loading word lists or unique content.
  const dict = getDictData(key[0]);
  return Object.hasOwn(dict, key) ? cardText(dict[key]) : null;
}

module.exports = { getSynonymCardDefinition, synonymKey, cardText };
