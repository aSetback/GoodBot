const { test } = require('node:test');
const assert = require('node:assert/strict');
const notify = require('../functions/notify.js');

// A guild with one member, "Ravix Fourhorn", and a character table.
function fakeClient(characters) {
    const updates = [];
    const member = { id: '233000384216432650', nickname: 'Ravix Fourhorn', user: { username: 'ravix_fh' } };
    const cache = new Map([[member.id, member]]);
    cache.find = (fn) => [...cache.values()].find(fn);
    const guild = {
        id: '1',
        members: {
            cache,
            fetch: async (arg) => {
                if (typeof arg === 'string') {
                    if (cache.has(arg)) return cache.get(arg);
                    throw new Error('Unknown Member');
                }
                return cache;
            },
        },
    };
    const findOne = async ({ where }) => characters.find(c => c.name.toLowerCase() === where.name.toLowerCase()) || null;
    const client = {
        notify,
        models: { character: { findOne, update: async (values, opts) => updates.push([values, opts]) } },
    };
    return { client, guild, updates };
}

test('pings a character whose name differs from the Discord name, via its recorded owner', async () => {
    const { client, guild, updates } = fakeClient([{ id: 148435, name: 'Ravix', mainID: null, memberID: '233000384216432650', pingID: null }]);
    const text = await notify.makeList(client, guild, ['Ravix']);
    assert.equal(text.trim(), '<@233000384216432650>');
    assert.deepEqual(updates[0][0], { pingID: '233000384216432650' });
});

test('pings a member matched by name even with no character record', async () => {
    const { client, guild } = fakeClient([]);
    const text = await notify.makeList(client, guild, ['Ravix Fourhorn']);
    assert.equal(text.trim(), '<@233000384216432650>');
});

test('reports characters it cannot match', async () => {
    const { client, guild } = fakeClient([{ id: 1, name: 'Someone', mainID: null, memberID: '999', pingID: null }]);
    const text = await notify.makeList(client, guild, ['Someone']);
    assert.match(text, /Could not find: Someone/);
});

const char = (id, name, mainID = null, memberID = null) => ({ id, name, mainID, memberID });
const raidOf = (...signups) => ({ signups: signups.map(character => ({ player: character.name, character })) });

test('unsigned lists players without a main who have not signed up', async () => {
    const oldRaid = raidOf(char(1, 'Thaco'), char(2, 'Soulsuck'), char(3, 'Senjua'));
    const newRaid = raidOf(char(3, 'Senjua'), char(9, 'Someone Else'));
    assert.deepEqual(await notify.getUnsigned({}, newRaid, oldRaid), ['Thaco', 'Soulsuck']);
});

test('unsigned treats an alt and its main as the same player', async () => {
    const oldRaid = raidOf(char(11, 'Priestalt', 10), char(20, 'Mainguy'));
    const newRaid = raidOf(char(10, 'Priestaros'), char(21, 'Altgal', 20));
    assert.deepEqual(await notify.getUnsigned({}, newRaid, oldRaid), []);
});

test('unsigned treats characters with the same owner as the same player, once', async () => {
    const oldRaid = raidOf(char(148288, 'Ravix Fourhorn', null, '233'), char(30, 'Twoalts', null, '555'), char(31, 'Twoalts Again', null, '555'));
    const newRaid = raidOf(char(148435, 'Ravix', null, '233'));
    assert.deepEqual(await notify.getUnsigned({}, newRaid, oldRaid), ['Twoalts']);
});
