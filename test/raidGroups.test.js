const { test } = require('node:test');
const assert = require('node:assert/strict');
const raidGroups = require('../functions/raidGroups');

test('position maps GoodBot roles to T/H/M/R', () => {
    assert.equal(raidGroups.position('tank', 'warrior'), 'tank');
    assert.equal(raidGroups.position('dps', 'hunter'), 'ranged');
    assert.equal(raidGroups.position('dps', 'mage'), 'ranged');
    assert.equal(raidGroups.position('dps', 'warlock'), 'ranged');
    assert.equal(raidGroups.position('dps', 'rogue'), 'melee');
    assert.equal(raidGroups.position('caster', 'mage'), 'ranged');
    assert.equal(raidGroups.position(null, null), 'melee');
});

test('buildMessages makes one embed per group, tanks first', () => {
    const members = [
        { name: 'Ravix', class: 'mage', role: 'caster', group: 1 },
        { name: 'Pawesome', class: 'druid', role: 'tank', group: 1 },
        { name: 'Girth', class: 'warrior', role: 'tank', group: 2 },
    ];
    const messages = raidGroups.buildMessages('Ony', '#02a64f', members, { tank: '<T>', druid: '<D>' });
    assert.equal(messages.length, 1);
    const [g1, g2] = messages[0];
    assert.equal(g1.title, 'Group 1 (2)');
    assert.equal(g1.description, '<D><T> Pawesome\nR Ravix');
    assert.equal(g1.author.name, 'Ony groups');
    assert.equal(g1.footer.text, 'T 1  ·  H 0  ·  M 0  ·  R 1');
    assert.equal(g2.title, 'Group 2 (1)');
    assert.equal(g1.color, 0x02a64f);
    assert.equal(raidGroups.buildMessages('x', 'bogus', members)[0][0].color, 0x02a64f);
});

test('buildMessages puts the bench last', () => {
    const members = [
        { name: 'Extra', class: 'rogue', role: 'dps', group: raidGroups.BENCH },
        { name: 'Ravix', class: 'mage', role: 'caster', group: 2 },
    ];
    const titles = raidGroups.buildMessages('Ony', '#02a64f', members)[0].map(e => e.title);
    assert.deepEqual(titles, ['Group 2 (1)', 'Bench (1)']);
});

test('buildMessages splits past Discord message limits', () => {
    const members = [];
    for (let g = 1; g <= 3; g++) {
        for (let i = 0; i < 40; i++) members.push({ name: 'Player' + 'x'.repeat(40) + g + i, class: 'rogue', role: 'dps', group: g });
    }
    const messages = raidGroups.buildMessages('Big', '#fff', members);
    assert.ok(messages.length > 1);
    assert.equal(messages.flat().length, 3);
});

test('inviteMacros splits at the 255-character macro limit', () => {
    const names = Array.from({ length: 20 }, (_, i) => 'Character' + i);
    const macros = raidGroups.inviteMacros(names);
    assert.ok(macros.length > 1);
    for (const m of macros) assert.ok(m.length <= 255, m.length + '');
    const all = macros.join(' ');
    for (const n of names) assert.ok(all.includes('"' + n + '"'));
    assert.deepEqual(raidGroups.inviteMacros([]), []);
});
