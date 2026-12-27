// Formats a raid's group split (set on the website's Groups tab, stored in
// raid_groups) as Discord embeds: one embed per group, tanks first, then
// healers, melee and ranged, each line the class + role emoji and the name.

const POSITION_ORDER = ['tank', 'healer', 'melee', 'ranged'];
// The bench is saved as this group number (same as the website's BENCH).
const BENCH = 100;
const POSITION_LETTER = { tank: 'T', healer: 'H', melee: 'M', ranged: 'R' };

// GoodBot stores tank/healer/dps/caster. Hunters are the ranged "dps", and some
// mages and warlocks are saved as "dps" too. Same as the website's groupSuggest.ts.
const RANGED_CLASSES = ['hunter', 'mage', 'warlock'];
function position(role, klass) {
    role = (role || '').toLowerCase();
    if (role === 'tank' || role === 'healer') return role;
    if (role === 'caster') return 'ranged';
    return RANGED_CLASSES.includes((klass || '').toLowerCase()) ? 'ranged' : 'melee';
}

function sortMembers(members) {
    return members.slice().sort((a, b) =>
        POSITION_ORDER.indexOf(position(a.role, a.class)) - POSITION_ORDER.indexOf(position(b.role, b.class)) ||
        (a.class || '').localeCompare(b.class || '') ||
        a.name.localeCompare(b.name)
    );
}

// members: [{name, class, role, group}]; emojis: {warrior: '<:GBwarrior:1>', tank: ...}
// Returns arrays of embed data, one array per message (Discord caps a
// message at 10 embeds and 6000 characters across them).
// Raw embed objects need the color as a number; raids store "#02a64f".
function colorNumber(color) {
    const hex = String(color || '').trim().replace(/^#/, '');
    return /^[0-9a-f]{6}$/i.test(hex) ? parseInt(hex, 16) : 0x02a64f;
}

function buildMessages(raidName, color, members, emojis = {}) {
    const groupNumbers = [...new Set(members.map(m => m.group))].sort((a, b) => a - b);
    const embeds = groupNumbers.map((number) => {
        const groupMembers = sortMembers(members.filter(m => m.group === number));
        const counts = { tank: 0, healer: 0, melee: 0, ranged: 0 };
        const lines = groupMembers.map((m) => {
            const pos = position(m.role, m.class);
            counts[pos]++;
            const roleEmoji = emojis[(m.role || '').toLowerCase()] || '';
            const classEmoji = emojis[(m.class || '').toLowerCase()] || '';
            const icons = (classEmoji + roleEmoji) || POSITION_LETTER[pos];
            return icons + ' ' + m.name;
        });
        return {
            title: (number === BENCH ? 'Bench' : 'Group ' + number) + ' (' + groupMembers.length + ')',
            description: lines.join('\n') || '-',
            color: colorNumber(color),
            footer: { text: POSITION_ORDER.map(p => POSITION_LETTER[p] + ' ' + counts[p]).join('  ·  ') },
        };
    });
    if (embeds.length) {
        embeds[0].author = { name: raidName + ' groups' };
    }

    const messages = [];
    let current = [];
    let size = 0;
    for (const embed of embeds) {
        const embedSize = embed.title.length + embed.description.length + embed.footer.text.length + (embed.author ? embed.author.name.length : 0);
        if (current.length && (current.length === 10 || size + embedSize > 5800)) {
            messages.push(current);
            current = [];
            size = 0;
        }
        current.push(embed);
        size += embedSize;
    }
    if (current.length) messages.push(current);
    return messages;
}

// WoW invite macros for a list of character names. A macro is capped at 255
// characters, so long lists are split across several.
function inviteMacros(names) {
    const wrap = (list) => '/run for _, m in pairs({' + list.map(n => '"' + n + '"').join(',') + '}) do InviteUnit(m) end';
    const macros = [];
    let current = [];
    for (const name of names) {
        if (current.length && wrap([...current, name]).length > 255) {
            macros.push(wrap(current));
            current = [];
        }
        current.push(name);
    }
    if (current.length) macros.push(wrap(current));
    return macros;
}

// Signup IDs in one group of a raid (as a Set of strings), or null when the
// raid has no group by that number.
async function groupSignupIDs(client, raidID, groupNumber) {
    const rows = await client.models.raidGroup.findAll({ where: { raidID: raidID, groupNumber: groupNumber } });
    return rows.length ? new Set(rows.map(r => String(r.signupID))) : null;
}

module.exports = { BENCH, position, sortMembers, buildMessages, inviteMacros, groupSignupIDs };
