const { test } = require('node:test');
const assert = require('node:assert/strict');
const signups = require('../functions/signups.js');

const warrior = { id: 1, name: 'Tanky', class: 'warrior', role: 'tank', mainID: null };
const priest = { id: 2, name: 'Healy', class: 'priest', role: 'healer', mainID: 1 };

// Just enough of the bot for a player signed up on their warrior, who picked dps in the role menu
function setup() {
    let signup = { id: 7, raidID: 1, player: 'Tanky', characterID: '1', signup: 'yes', role: 'dps' };
    let replies = [];
    let characters = [warrior, priest];
    let client = {
        signups,
        set: { validName: () => true, validCombo: () => true },
        general: { ucfirst: name => name },
        log: { write: () => {} },
        embed: { update: () => {} },
        raid: { get: async () => ({ id: 1 }) },
        character: {
            get: async (client, name) => characters.find(row => row.name == name),
            getByID: async (client, id) => characters.find(row => row.id == id),
            getMainForMember: async () => warrior,
            getAlts: async () => [priest]
        },
        models: {
            character: { findOne: async ({ where }) => characters.find(row => row.id == where.id) },
            signup: { findOne: async () => ({ ...signup }), update: async (record) => { Object.assign(signup, record); } }
        }
    };
    let interaction = { user: { id: '5' }, guild: { id: '9' }, reply: async (message) => { replies.push(message.content); } };
    return { client, interaction, signup, replies };
}

test('switching to an alt drops the role picked for the previous character', async () => {
    let { client, interaction, signup, replies } = setup();
    await signups.selectAlt(client, { ...interaction, values: ['2'] });
    assert.equal(signup.player, 'Healy');
    assert.equal(signup.role, null);
    assert.match(replies[0], /Healy \(healer\)/);
    await signups.roleChange(client, { ...interaction, values: ['caster'] });
    assert.equal(signup.role, 'caster');
});

test('selecting the same character again keeps the picked role', async () => {
    let { client, interaction, signup } = setup();
    await signups.selectAlt(client, { ...interaction, values: ['1'] });
    assert.equal(signup.role, 'dps');
});

test('signing up again keeps the picked role, unless it is on another character', async () => {
    let { client, interaction, signup } = setup();
    await signups.set(client, { id: 1 }, 'Tanky', 'yes', interaction);
    assert.equal(signup.role, 'dps');
    await signups.set(client, { id: 1 }, 'Healy', 'yes', interaction);
    assert.equal(signup.player, 'Healy');
    assert.equal(signup.role, null);
});
