const test = require('node:test');
const assert = require('node:assert');
const { TRIGGER } = require('../functions/wavQueue.js');

test('wavQueue trigger', () => {
  assert.strictEqual('goodbotwav: are you a pokemon from dbz abridged'.match(TRIGGER)[1], 'are you a pokemon from dbz abridged');
  assert.strictEqual('GoodBotWav:the whale song'.match(TRIGGER)[1], 'the whale song');
  assert.strictEqual('hey goodbotwav: x'.match(TRIGGER), null);
  assert.strictEqual('goodbotwav'.match(TRIGGER), null);
});
