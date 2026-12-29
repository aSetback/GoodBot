const fs = require("fs");

const validCombos = [
    'warrior-tank',
    'warrior-dps',
    'hunter-dps',
    'rogue-dps',
    'rogue-tank',
    'mage-caster',
    'mage-healer',
    'warlock-caster',
    'warlock-tank',
    'priest-healer',
    'paladin-healer',
    'druid-healer',
    'druid-caster',
    'druid-dps',
    'druid-tank',
    'priest-caster',
    'paladin-dps',
    'paladin-tank',
    'shaman-dps',
    'shaman-caster',
    'shaman-healer',
    'shaman-tank',
    'dk-dps',
    'dk-tank',
    'monk-dps',
    'monk-tank',
    'monk-healer',
    'dh-dps',
    'dh-tank',
    'evoker-dps',
    'evoker-healer'
];

module.exports = {
    hasClass: (client, guild, player) => {
        let promise = new Promise((resolve, reject) => {
            client.models.character.findOne({ where: {'name': player, 'guildID': guild.id}}).then((character) => {
                if (character) {
                    resolve(character.class);
                } else {
                    resolve(false);
                }
            });
        });
        return promise;
    },
    hasRole: (client, guild, player) => {
        let promise = new Promise((resolve, reject) => {
            client.models.character.findOne({ where: {'name': player, 'guildID': guild.id}}).then((character) => {
                if (character) {
                    resolve(character.role);
                } else {
                    resolve(false);
                }
            });
        });
        return promise;
    },
    hasFaction: (client, member) => {
        let horde = member.guild.roles.cache.find(role => role.name.toLowerCase() === 'horde');
        let alliance = member.guild.roles.cache.find(role => role.name.toLowerCase() === 'alliance');
        if ((horde && alliance) && (member.roles.cache.has(horde.id) || member.roles.cache.has(alliance.id))) {
            return true;
        }
        return false;
    },
    // One or two words (WoW Forever has last names), optionally with a "-Realm"
    validName: (name) => {
        return /^[\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*(?: [\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*)?$/u.test(name);
    },
    validCombo: (character) => {
        let playerCombo = character.class.toLowerCase() + '-' + character.role.toLowerCase();
        return validCombos.includes(playerCombo);
    },
    classRoles: (className) => {
        return validCombos.map(combo => combo.split('-')).filter(combo => combo[0] == className).map(combo => combo[1]);
    }
}
