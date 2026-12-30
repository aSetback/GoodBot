const { test } = require('node:test');
const assert = require('node:assert/strict');
const command = require('../slashcommands/raid/addrules.js');
const raidRules = require('../functions/raidRules.js');

function setup(rows = [], {failing = false} = {}) {
    const versions = [], replies = [];
    const client = {
        raidRules,
        sequelize: {transaction: async (run) => { if (failing) throw new Error('no database'); return run({}); }},
        models: {
            raidRules: {
                findOne: async ({where}) => rows.find(r => r.name.toLowerCase() == where.name.toLowerCase() && r.guildID == where.guildID),
                update: async (values, {where}) => Object.assign(rows.find(r => r.id == where.id), values),
                create: async (values) => { const row = {id: rows.length + 1, ...values}; rows.push(row); return row; }
            },
            raidRulesVersion: {
                count: async ({where}) => versions.filter(v => v.raidRulesID == where.raidRulesID).length,
                create: async (values) => { versions.push(values); }
            }
        }
    };
    const save = async (name, rules) => {
        await command.modalResponse(client, {
            guild: {id: '1'}, member: {id: '7', displayName: 'Dave'},
            fields: {getTextInputValue: (id) => ({name, rules})[id]},
            reply: async (r) => { replies.push(r); }
        });
        return replies.at(-1);
    };
    return {rows, versions, save};
}

test('new rules get a first version with who wrote them', async () => {
    const s = setup();
    assert.match(await s.save(' Naxx ', 'MS > OS'), /"Naxx" has been updated/);
    assert.equal(s.rows[0].name, 'Naxx');
    assert.deepEqual(s.versions, [{raidRulesID: 1, guildID: '1', name: 'Naxx', rules: 'MS > OS', memberID: '7', memberName: 'Dave'}]);
});

test('the first change to older rules keeps the old text', async () => {
    const updatedAt = new Date('2024-01-01');
    const s = setup([{id: 5, guildID: '1', name: 'Naxx', rules: 'old', updatedAt}, {id: 6, guildID: '2', name: 'Naxx', rules: 'other'}]);
    await s.save('Naxx', 'new');
    await s.save('Naxx', 'newer');
    await s.save('Naxx', 'newer');
    assert.deepEqual(s.versions.map(v => v.rules), ['old', 'new', 'newer']);
    assert.equal(s.versions[0].createdAt, updatedAt);
    assert.equal(s.versions[0].memberID, undefined);
    assert.deepEqual(s.rows.map(r => r.rules), ['newer', 'other']);
});

test('a failed save says so', async (t) => {
    t.mock.method(console, 'error', () => {});
    assert.match((await setup([], {failing: true}).save('Naxx', 'x')).content, /could not be saved/);
    assert.match((await setup().save('  ', 'x')).content, /name/);
});
