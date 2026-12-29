const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Collection, PermissionsBitField } = require('discord.js');
const command = require('../slashcommands/utility/deletecategory.js');
const interactionCreate = require('../events/interactionCreate.js');

function setup({admin = true, failing = []} = {}) {
    const deleted = [], replies = [];
    const cache = new Collection();
    const add = (id, name, type, parentId = null) => cache.set(id, {
        id, name, type, parentId, rawPosition: Number(id),
        delete: async () => {
            if (failing.includes(id)) throw new Error('Missing Permissions');
            deleted.push(id); cache.delete(id);
        }
    });
    add('10', 'Archives-Phase 2', 4);
    add('20', 'General', 4);
    add('30', 'Raids', 4);
    add('11', 'dec-8-bfd', 0, '10');
    add('12', 'dec-9-bfd', 0, '10');
    add('21', 'memes', 0, '20');
    add('1', 'no-category', 0);
    const client = {log: {write() {}}, slashCommands: new Map([['deletecategory', command]])};
    const make = (kind, extra) => ({
        commandName: 'deletecategory', guild: {channels: {cache}}, channelId: '11',
        member: {permissions: new PermissionsBitField(admin ? 8n : 0n)},
        isButton: () => kind == 'button', isModalSubmit: () => false, isStringSelectMenu: () => false,
        isAutocomplete: () => kind == 'autocomplete', isCommand: () => kind == 'command',
        respond: async (r) => { replies.push(r); }, reply: async (r) => { replies.push(r); },
        update: async (r) => { replies.push(r); }, editReply: async (r) => { replies.push(r); },
        ...extra
    });
    const send = async (kind, extra) => {
        await interactionCreate(client, make(kind, extra));
        await new Promise((resolve) => setTimeout(resolve, 10));
        return replies.at(-1);
    };
    return {
        deleted, add,
        type: (text) => send('autocomplete', {options: {getFocused: () => text}}),
        run: (category) => send('command', {options: {getString: () => category}}),
        press: (customId) => send('button', {customId})
    };
}
const ids = (reply) => reply.components[0].toJSON().components.map(c => c.custom_id);

test('autocomplete lists categories with channel counts and filters by text', async () => {
    const s = setup();
    assert.deepEqual(await s.type(''), [
        {name: 'Archives-Phase 2 (2 channels)', value: '10'},
        {name: 'General (1 channel)', value: '20'},
        {name: 'Raids (0 channels)', value: '30'}
    ]);
    assert.deepEqual((await s.type('PHASE')).map(c => c.value), ['10']);
    assert.deepEqual(await setup({admin: false}).type(''), []);
});

test('running the command only asks, and No deletes nothing', async () => {
    const s = setup();
    const reply = await s.run('10');
    assert.equal(reply.ephemeral, true);
    assert.match(reply.content, /Are you sure.*2 channels/);
    await s.press(ids(reply)[1]);
    assert.deepEqual(s.deleted, []);
});

test('Yes deletes only that category, current channel last', async () => {
    const s = setup();
    const reply = await s.press(ids(await s.run('Archives-Phase 2'))[0]);
    assert.deepEqual(s.deleted, ['12', '11', '10']);
    assert.match(reply.content, /Deleted the category/);
});

test('Yes asks again if the category changed', async () => {
    const s = setup();
    const yes = ids(await s.run('10'))[0];
    s.add('13', 'new-channel', 0, '10');
    assert.match((await s.press(yes)).content, /have changed.*3 channels/);
    assert.deepEqual(s.deleted, []);
});

test('the category is kept when a channel cannot be deleted', async (t) => {
    t.mock.method(console, 'error', () => {});
    const s = setup({failing: ['12']});
    const reply = await s.press(ids(await s.run('10'))[0]);
    assert.deepEqual(s.deleted, ['11']);
    assert.match(reply.content, /Deleted 1 of 2 channels.*was kept/);
});

test('non-admins cannot run or confirm', async () => {
    const s = setup({admin: false});
    assert.match((await s.run('10')).content, /Only server administrators/);
    assert.match((await s.press('sc-button-deletecategory-yes-10-2')).content, /Only server administrators/);
    assert.deepEqual(s.deleted, []);
});

test('duplicate and unknown names are refused', async () => {
    const s = setup();
    s.add('40', 'Raids', 4);
    assert.match((await s.run('Raids')).content, /more than one/);
    assert.match((await s.run('Nope')).content, /could not be found/);
});
