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

test('Gargul export is base64(zlib(JSON)) in the softres.it "Gargul Export" shape', () => {
    const zlib = require('node:zlib');
    let exportString = reserves.gargulExport({ id: 'goodbot-42', url: 'https://discord.com/channels/1/2', createdAt: 1700000000 }, [
        { player: 'setback', class: 'dk', itemID: '19019' },
        { player: 'Setback', class: 'dk', itemID: '17076' },
        { player: 'healz', class: 'Priest', itemID: '18814' },
        { player: 'mystery', class: null, itemID: '17063' },
        { player: 'noid', class: 'mage', itemID: null },
    ]);
    assert.match(exportString, /^[A-Za-z0-9+/]+=*$/);
    assert.ok(!exportString.includes(','), 'a comma would make Gargul treat it as CSV');
    let data = JSON.parse(zlib.inflateSync(Buffer.from(exportString, 'base64')).toString('utf8'));
    assert.equal(data.metadata.id, 'goodbot-42');
    assert.deepEqual(data.hardreserves, []);
    assert.deepEqual(data.softreserves, [
        { name: 'Setback', class: 'death knight', note: '', plusOnes: 0, items: [{ id: 19019 }, { id: 17076 }] },
        { name: 'Healz', class: 'priest', note: '', plusOnes: 0, items: [{ id: 18814 }] },
        { name: 'Mystery', class: 'priest', note: '', plusOnes: 0, items: [{ id: 17063 }] },
    ]);
});
