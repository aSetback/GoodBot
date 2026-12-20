const { test } = require('node:test');
const assert = require('node:assert/strict');
const reserveLink = require('../functions/reserveLink.js');
const timestamp = require('../functions/timestamp.js');
const embed = require('../functions/embed.js');
const raidlink = require('../slashcommands/reserves/raidlink.js');

const RAID = { id: 42486, memberID: '93398761979514880', softreserve: true };
const decode = (url) => Buffer.from(url.split('/r/')[1], 'base64url').toString('utf8');

test('url carries the raid and member IDs the website checks', () => {
    assert.equal(decode(reserveLink.url(RAID)), '42486:93398761979514880');
});

test('the Reserves button on the sign-up uses the token link, not the bare raid ID', async () => {
    const { ButtonBuilder } = require('discord.js');
    let sent;
    let button = (id) => new ButtonBuilder().setStyle('Success').setLabel(id).setCustomId(id);
    let client = { reserveLink, buttons: {
        yes: button('+'), no: button('-'), maybe: button('m'),
        reserves: new ButtonBuilder().setStyle('Link').setLabel('Reserves').setURL('https://goodbot.me/r/')
    } };
    let channel = { messages: { fetchPinned: async () => ({ last: () => ({ edit: (m) => { sent = m; } }) }) } };
    await embed.edit(client, channel, {}, RAID);
    assert.equal(sent.components[0].toJSON().components[3].url, reserveLink.url(RAID));
});

test('raidType upper-cases and expands abbreviations', () => {
    assert.equal(reserveLink.raidType('ony'), 'ONY');
    assert.equal(reserveLink.raidType('Onyxia'), 'ONY');
    assert.equal(reserveLink.raidType('mc + kz'), 'MC+KARA');
    assert.equal(reserveLink.raidType(' + '), '');
});

test('parseDate reads dates relative to today in Eastern time', () => {
    let now = new Date('2026-12-21T03:00:00Z'); // still Dec 20 in New York
    assert.equal(reserveLink.parseDate(null, now), '2026-12-20');
    assert.equal(reserveLink.parseDate('Dec-20', now), '2026-12-20');
    assert.equal(reserveLink.parseDate('december 26', now), '2026-12-26');
    assert.equal(reserveLink.parseDate('1/5', now), '2027-01-05');
    assert.equal(reserveLink.parseDate('2026-12-31', now), '2026-12-31');
    for (const bad of ['Feb-30', '13/1', 'soon', 'xyz-4']) {
        assert.equal(reserveLink.parseDate(bad, now), null, bad);
    }
});

test('eastern shows EST in winter and EDT in summer', () => {
    assert.equal(timestamp.eastern('2026-12-20T19:40:43Z'), '2:40 PM EST, 12/20/2026');
    assert.equal(timestamp.eastern('2026-07-01T03:05:00Z'), '11:05 PM EDT, 06/30/2026');
});

function runRaidlink(options, { canManage = true, loot = ['WF-ONY'] } = {}) {
    let created = [], reply;
    let client = {
        reserveLink,
        permission: { manageChannel: () => canManage },
        reserves: require('../functions/reserves.js'),
        customOptions: { get: async () => 'forever' },
        models: {
            reserveItem: { findOne: async ({ where }) => loot.includes(where.raid) ? {} : null },
            raid: { create: async (record) => { created.push(record); return { id: 7, ...record }; } }
        }
    };
    let interaction = {
        guild: { id: '1' }, user: { id: '2' }, member: {}, channel: {},
        options: { getString: (name) => options[name] ?? null },
        reply: async (message) => { reply = message; }
    };
    return raidlink.run(client, interaction).then(() => ({ created, reply }));
}

test('/raidlink creates a soft reserve raid with no channel and replies with its link', async () => {
    let { created, reply } = await runRaidlink({ raid: 'ony', date: '2027-01-02' });
    assert.equal(created.length, 1);
    assert.deepEqual(
        [created[0].raid, created[0].date, created[0].softreserve, created[0].channelID, created[0].name],
        ['ONY', '2027-01-02', true, '0', 'ONY']);
    assert.ok(reply.content.includes(reserveLink.url({ id: 7, memberID: '2' })));
});

test('/raidlink creates nothing without permission, loot, or a readable date', async () => {
    for (const [options, setup] of [
        [{ raid: 'ony' }, { canManage: false }],
        [{ raid: 'ony+mc' }, {}],
        [{ raid: '+' }, {}],
        [{ raid: 'ony', date: 'soon' }, {}],
    ]) {
        let { created, reply } = await runRaidlink(options, setup);
        assert.equal(created.length, 0);
        assert.equal(reply.ephemeral, true);
    }
});
