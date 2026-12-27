const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Op } = require('sequelize');
const reserves = require('../functions/reserves.js');
const command = require('../slashcommands/reserves/reserve.js');

const bdItems = require('../items/wf-bd-items.json').map((item, index) => ({ id: index + 1, itemID: item[0], raid: item[1], name: item[2] }));

// Just enough of the bot to run /reserve in a Barrow Deeps channel where Setback is signed up
function setup({ item, character = 'Setback', characters = [], failItems = false }) {
    let replies = [];
    let saved = [];
    let matches = (row, where) => Object.keys(where).every(key => row[key] == where[key]);
    let findItems = (where) => {
        if (failItems) throw new Error('database down');
        if (where.id) return bdItems.filter(row => row.id == where.id);
        return where[Op.or].flatMap(part => bdItems.filter(row => {
            let name = row.name.toLowerCase();
            let like = part.name[Op.like];
            return row.raid == part.raid && (like ? name.includes(like.slice(1, -1).toLowerCase()) : name == part.name.toLowerCase());
        }));
    };
    let signups = [{ id: 7, raidID: 1, player: 'Setback' }];
    let client = {
        reserves,
        customOptions: { get: async () => 'forever' },
        raid: { get: async () => ({ id: 1, raid: 'BD', guildID: '1', softreserve: true }) },
        character: {
            get: async (client, name) => characters.find(row => row.name.toLowerCase() == name) || null,
            getAlts: async (client, main) => characters.filter(row => row.mainID == main.id)
        },
        general: { ucfirst: name => name },
        log: { write: () => {} },
        models: {
            signup: { findOne: async ({ where }) => signups.find(row => row.raidID == where.raidID && row.player.toLowerCase() == where.player.toLowerCase()) || null },
            reserveItem: { findOne: async ({ where }) => findItems(where)[0] || null, findAll: async ({ where }) => findItems(where) },
            reserveItemAlias: { findOne: async () => null },
            reserveLog: { create: async () => {} },
            raidReserve: {
                findOne: async ({ where, include }) => {
                    let row = saved.find(row => matches(row, where));
                    return row && include ? { ...row, item: bdItems.find(item => item.id == row.reserveItemID) } : row || null;
                },
                findAll: async ({ where }) => saved.filter(row => matches(row, where)),
                create: async (row) => { saved.push({ id: saved.length + 1, ...row }); },
                update: async (values, { where }) => { saved.filter(row => row.id == where.id).forEach(row => Object.assign(row, values)); }
            }
        }
    };
    let interaction = {
        options: { getString: (name) => name == 'reserve' ? item : character },
        deferReply: async () => {},
        editReply: async (message) => {
            if (message.content.length > 2000) throw new Error('Invalid Form Body');
            replies.push(message.content);
        },
        user: { id: '5', username: 'setback' }, member: {}, channel: {}, guild: { id: '1' }
    };
    return { client, interaction, replies, saved };
}

async function run(options) {
    let bot = setup(options);
    await command.run(bot.client, bot.interaction);
    await new Promise(resolve => setTimeout(resolve, 20));
    assert.equal(bot.replies.length, 1, '/reserve must always reply exactly once');
    return { reply: bot.replies[0], saved: bot.saved };
}

test('/reserve sets an exact match', async () => {
    let { reply, saved } = await run({ item: 'Paradox Band' });
    assert.match(reply, /set on Paradox Band for Setback/);
    assert.equal(saved.length, 1);
});

test('/reserve accepts part of a name', async () => {
    assert.match((await run({ item: 'paradox' })).reply, /set on Paradox Band/);
});

test('/reserve accepts curly apostrophes from phones', async () => {
    assert.match((await run({ item: 'Hunter\u2019s Trophy' })).reply, /set on Hunter's Trophy/);
});

test('/reserve replies when the item does not exist', async () => {
    assert.match((await run({ item: 'Thunderfury' })).reply, /unable to find \*\*Thunderfury/);
});

test('/reserve keeps a long list of matches under the Discord limit', async () => {
    assert.match((await run({ item: 'e' })).reply, /and \d+ more/);
});

test('/reserve replies when the character is unknown or not signed up', async () => {
    assert.match((await run({ item: 'Paradox Band', character: 'Nobody' })).reply, /couldn't find nobody/);
    assert.match((await run({ item: 'Paradox Band', character: 'Main', characters: [{ id: 1, name: 'Main' }] })).reply, /couldn't find main/);
});

test('/reserve finds a signed-up alt that is not the first alt', async () => {
    let characters = [{ id: 1, name: 'Main' }, { id: 2, name: 'Other', mainID: 1 }, { id: 3, name: 'Setback', mainID: 1 }];
    assert.match((await run({ item: 'Paradox Band', character: 'Main', characters })).reply, /for Setback/);
});

test('/reserve replies when something breaks', async () => {
    assert.match((await run({ item: 'Paradox Band', failItems: true })).reply, /Something went wrong/);
});
