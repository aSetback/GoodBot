const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const reserves = require('../functions/reserves.js');

function fakeClient(version) {
    return { reserves, customOptions: { get: async () => version } };
}

test('classic servers keep the plain raid type', async () => {
    assert.deepEqual(await reserves.itemRaidKeys(fakeClient(false), { raid: 'Ony', guildID: '1' }), ['Ony']);
    assert.deepEqual(await reserves.itemRaidKeys(fakeClient('classic'), { raid: 'MC+Ony', guildID: '1' }), ['MC', 'Ony']);
});

test('WoW Forever servers use the WF- loot tables', async () => {
    let client = fakeClient('forever');
    assert.deepEqual(await reserves.itemRaidKeys(client, { raid: 'ony', guildID: '1' }), ['WF-ONY']);
    assert.deepEqual(await reserves.itemRaidKeys(client, { raid: 'HS+BD', guildID: '1' }), ['WF-HS', 'WF-BD']);
    assert.deepEqual(await reserves.itemRaidKeys(client, { raid: 'HYJAL', guildID: '1' }), ['WF-HS']);
    assert.deepEqual(await reserves.itemRaidKeys(client, { raid: 'Barrow Deeps', guildID: '1' }), ['WF-BD']);
});

test('WoW Forever item files are tagged with their WF- raid key', () => {
    for (const [file, key] of [['wf-ony', 'WF-ONY'], ['wf-bd', 'WF-BD'], ['wf-hs', 'WF-HS']]) {
        let items = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'items', file + '-items.json'), 'utf8'));
        assert.ok(items.length > 0, file + ' is empty');
        for (const item of items) {
            assert.equal(item[1], key);
            assert.match(item[0], /^\d+$/);
            assert.ok(item[2].length > 0);
        }
    }
});
