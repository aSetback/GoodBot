const test = require('node:test');
const assert = require('node:assert');
const { parse } = require('../functions/relay.js');

const msg = (content, extra = {}) => ({ content, embeds: [], author: { username: 'GuildBridge', bot: true }, member: null, ...extra });

test('relay parse: webhook uses the webhook name', () => {
  assert.deepStrictEqual(parse(msg('lfg strat', { webhookId: '1', author: { username: 'Thrall' } })), { name: 'Thrall', text: 'lfg strat' });
});

test('relay parse: name in the text', () => {
  assert.deepStrictEqual(parse(msg('**Jaina**: anyone up for MC?')), { name: 'Jaina', text: 'anyone up for MC?' });
  assert.deepStrictEqual(parse(msg('[Jaina]: hi')), { name: 'Jaina', text: 'hi' });
  assert.deepStrictEqual(parse(msg('Jaina: hi: there')), { name: 'Jaina', text: 'hi: there' });
});

test('relay parse: embed author', () => {
  assert.deepStrictEqual(parse(msg('', { embeds: [{ author: { name: 'Sylvanas' }, description: 'gz' }] })), { name: 'Sylvanas', text: 'gz' });
});

test('relay parse: no name falls back to the poster', () => {
  assert.deepStrictEqual(parse(msg('just text')), { name: 'GuildBridge', text: 'just text' });
});

test('relay parse: a human author is the speaker, even with "X:" in the text', () => {
  assert.deepStrictEqual(parse(msg('Note: raid at 8', { author: { username: 'korexx', bot: false }, member: { displayName: 'Korex' } })), { name: 'Korex', text: 'Note: raid at 8' });
});
