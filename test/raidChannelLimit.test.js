const test = require('node:test');
const assert = require('node:assert');
const raidFunctions = require('../functions/raid.js');

const limitError = Object.assign(new Error('Maximum number of server channels reached (500)'), {code: 30013});

function setup() {
    const replies = [];
    const guild = {
        id: '1',
        name: 'Choo Choo',
        members: {fetch: async () => {}},
        channels: {
            cache: [{name: 'Raid Signups', type: 4, permissionsFor: () => ({has: () => true})}],
            create: async () => { throw limitError; }
        }
    };
    const raid = {raid: 'BD', name: 'Barrow Deeps', date: '2026-12-26', dataValues: {id: 5}};
    const client = {
        raid: {...raidFunctions, get: async () => raid, factionRequired: async () => false},
        customOptions: {get: async () => null},
        models: {raidCategory: {findOne: async () => null}},
        guilds: {cache: [guild]}
    };
    const interaction = {
        guild, channel: {name: 'dec-26-barrow-deeps'}, user: {id: '2'}, member: {},
        options: {getString: (name) => name == 'server' ? '1' : null},
        fields: {getTextInputValue: (name) => ({raidName: 'BD', raidDate: 'Jan-2', raidType: 'BD'})[name] || ''},
        reply: async (r) => { replies.push(r.content); },
        deferReply: async () => {},
        editReply: async (r) => { replies.push(r.content); }
    };
    return {client, interaction, replies};
}

for (const [name, handler] of [['dupe', 'run'], ['crosspost', 'run'], ['raid', 'modalResponse']]) {
    test('/' + name + ' tells the user when the server is out of channels', async (t) => {
        t.mock.method(console, 'error', () => {});
        const {client, interaction, replies} = setup();
        await require('../slashcommands/raid/' + name + '.js')[handler](client, interaction);
        await new Promise((resolve) => setTimeout(resolve, 20));
        assert.equal(replies.length, 1);
        assert.match(replies[0], /Choo Choo is at Discord's 500-channel limit/);
    });
}
