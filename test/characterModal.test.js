const { test } = require('node:test');
const assert = require('node:assert/strict');
const { ModalSubmitFields, Collection } = require('discord.js');
const interactionCreate = require('../events/interactionCreate.js');
const set = require('../functions/set.js');

const option = (label, value = label.toLowerCase()) => ({label, value});
const classOptions = [option('Monk'), option('Evoker'), option('Demon Hunter', 'DH'), option('Death Knight', 'DK'), option('Druid'), option('Hunter'), option('Mage'),
    option('Paladin'), option('Priest'), option('Rogue'), option('Shaman'), option('Warlock'), option('Warrior')];
const roleOptions = [option('Healer'), option('Tank'), option('Caster'), option('DPS')];

function setup({version = false, main = {id: 1, name: 'Tanky', mainID: null}, nickFails = false, characters = []} = {}) {
    const updates = [], claims = [], replies = [], modals = [], selected = [];
    const client = {
        config: {classOptions, roleOptions}, set,
        general: require('../functions/general.js'),
        characterModal: require('../functions/characterModal.js'),
        signups: {...require('../functions/signups.js'), selectAlt: async (c, i, id) => { selected.push(id); }},
        customOptions: {get: async () => version},
        models: {character: {update: async (values, {where}) => { updates.push({...where, ...values}); }}},
        character: {
            get: async (c, name) => characters.find(row => row.name == name) || null,
            getMainForMember: async () => main,
            claim: async (c, member, name, values) => { claims.push({name, ...values}); return {id: 9}; }
        },
        log: {write() {}},
        slashCommands: new Map([['setup', require('../slashcommands/utility/setup.js')], ['set', require('../slashcommands/character/set.js')]])
    };
    const send = async (kind, extra) => {
        await interactionCreate(client, {
            guild: {id: '5'},
            member: {setNickname: async () => { if (nickFails) throw new Error('Missing Permissions'); }},
            isButton: () => kind == 'button', isModalSubmit: () => kind == 'modal', isStringSelectMenu: () => kind == 'select',
            isAutocomplete: () => false, isCommand: () => kind == 'command',
            reply: async (r) => { replies.push(r); }, showModal: async (m) => { modals.push(m.toJSON()); },
            ...extra
        });
        await new Promise((resolve) => setTimeout(resolve, 10));
    };
    return {
        set: async (name) => { await send('command', {commandName: 'set', options: {getString: () => name}}); return modals.at(-1); },
        updates, claims, replies, modals, selected,
        press: async (customId) => { await send('button', {customId}); return modals.at(-1); },
        pick: async (value) => { await send('select', {customId: 'altSelect', values: [value]}); return modals.at(-1); },
        submit: async (modal, name, className, role) => {
            const values = {className: [className], roleName: [role]};
            // Same shape discord.js gives a submitted modal
            const components = modal.components.map(l => ({type: 18, component: {
                type: l.component.type, customId: l.component.custom_id, value: name, values: values[l.component.custom_id]
            }}));
            await send('modal', {customId: modal.custom_id, fields: new ModalSubmitFields(components, new Collection())});
            return replies.at(-1);
        }
    };
}
const inputs = (modal) => modal.components.map(l => l.component);
const chosen = (select) => select.options.filter(o => o.default).map(o => o.value);

test('main: one modal with dropdowns, saved in one go', async () => {
    const s = setup();
    const modal = await s.press('sc-button-setup-main');
    assert.deepEqual(inputs(modal).map(i => i.type), [4, 3, 3]);
    assert.equal(inputs(modal)[1].options.length, 13);
    const reply = await s.submit(modal, 'zugzug', 'DK', 'tank');
    assert.deepEqual(s.claims, [{name: 'Zugzug', mainID: null, class: 'dk', role: 'tank'}]);
    assert.match(reply.content, /Zugzug.*your main/);
});

test('main: still saved when the nickname cannot be changed', async () => {
    const s = setup({nickFails: true});
    const reply = await s.submit(await s.press('sc-button-setup-main'), 'zugzug', 'warrior', 'tank');
    assert.equal(s.claims.length, 1);
    assert.match(reply.content, /unable to change your nickname/);
});

test('alt: linked to the main, and needs one', async () => {
    let s = setup();
    await s.submit(await s.press('sc-button-setup-alt'), 'healy', 'priest', 'healer');
    assert.deepEqual(s.claims, [{name: 'Healy', mainID: 1, class: 'priest', role: 'healer'}]);
    s = setup({main: null});
    const reply = await s.submit(await s.press('sc-button-setup-alt'), 'healy', 'priest', 'healer');
    assert.match(reply.content, /main character first/);
    assert.deepEqual(s.claims, []);
});

test('new character from a sign-up is saved and selected', async () => {
    const s = setup();
    await s.submit(await s.pick('new'), 'healy', 'priest', 'healer');
    assert.deepEqual(s.claims, [{name: 'Healy', mainID: 1, class: 'priest', role: 'healer'}]);
    assert.deepEqual(s.selected, [9]);
});

for (const [name, open] of [['main', s => s.press('sc-button-setup-main')], ['alt', s => s.press('sc-button-setup-alt')], ['new', s => s.pick('new')], ['set', s => s.set('anne')]]) {
    test(name + ': a bad combination saves nothing, and Try again reopens the modal filled in', async () => {
        const s = setup();
        const first = await open(s);
        const reply = await s.submit(first, "anne-marie o'neil", 'mage', 'tank');
        assert.deepEqual(s.claims, []);
        assert.match(reply.content, /Mage.*can't be.*Tank.*Caster, Healer/);
        assert.equal(reply.ephemeral, true);
        const again = await s.press(reply.components[0].toJSON().components[0].custom_id);
        assert.equal(again.custom_id, first.custom_id);
        const [nameInput, classSelect, roleSelect] = inputs(again);
        assert.equal(nameInput.custom_id, inputs(first)[0].custom_id);
        assert.equal(nameInput.value.toLowerCase(), "anne-marie o'neil");
        assert.deepEqual(chosen(classSelect), ['mage']);
        assert.deepEqual(chosen(roleSelect), ['tank']);
    });
}

test('the retry button ID stays within Discord\'s 100 characters', async () => {
    const s = setup();
    const reply = await s.submit(await s.press('sc-button-setup-main'), '1'.repeat(40), 'warlock', 'healer');
    assert.match(reply.content, /not a valid character name/);
    const id = reply.components[0].toJSON().components[0].custom_id;
    assert.ok(id.length <= 100 && id.endsWith('1'.repeat(40)));
});

test('classes follow the WoW version, unless it is unknown', async () => {
    const count = async (version) => inputs(await setup({version}).press('sc-button-setup-main'))[1].options.length;
    for (const [version, expected] of [['classic', 9], ['forever', 9], ['tbc', 9], ['wotlk', 10], ['cata', 10], ['mop', 11], ['Retail', 13], ['The Burning Crusade', 13], [false, 13]]) {
        assert.equal(await count(version), expected, String(version));
    }
});

test('names', () => {
    for (const name of ['Zug', 'Zug Zugson', 'Ærøskøbing', 'Тест', "Anne-kel'thuzad"]) assert.ok(set.validName(name), name);
    for (const name of ['', 'John7264', 'A | B', 'One Two Three', 'Test_user']) assert.ok(!set.validName(name), name);
});

test('/set fills in the current class and role, and keeps the owner', async () => {
    const s = setup({characters: [{id: 3, name: 'Healy', class: 'priest', role: 'healer'}]});
    const modal = await s.set('healy');
    const [name, classSelect, roleSelect] = inputs(modal);
    assert.equal(name.value, 'Healy');
    assert.deepEqual([...chosen(classSelect), ...chosen(roleSelect)], ['priest', 'healer']);
    const reply = await s.submit(modal, 'Healy', 'priest', 'caster');
    assert.deepEqual(s.updates, [{id: 3, class: 'priest', role: 'caster'}]);
    assert.deepEqual(s.claims, []);
    assert.match(reply.content, /Healy.*Priest Caster/);
});

test('/set creates a character that does not exist, with its full hyphenated name', async () => {
    const s = setup();
    await s.submit(await s.set('anne-marie'), 'anne-marie', 'mage', 'caster');
    assert.deepEqual(s.claims, [{name: 'Anne-marie', class: 'mage', role: 'caster'}]);
    assert.match((await s.submit(await s.set('John7264'), 'John7264', 'mage', 'caster')).content, /not a valid character name/);
});

test('/set still works for existing characters with odd names, and handles short and long input', async () => {
    const s = setup({characters: [{id: 4, name: 'John7264', class: 'mage', role: 'dps'}, {id: 5, name: '7', class: null, role: null}]});
    await s.submit(await s.set('John7264'), 'John7264', 'mage', 'caster');
    assert.deepEqual(s.updates, [{id: 4, class: 'mage', role: 'caster'}]);
    assert.equal(inputs(await s.set('7'))[0].min_length, 1);
    assert.equal(inputs(await s.set('x'.repeat(200)))[0].value.length, 40);
});
