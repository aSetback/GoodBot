// Saves a guild's rule sets and their history (models/raidRulesVersion.js).
// The website does the same in src/lib/raidRules.ts.
module.exports = {
    // Creates the rule set, or changes the one with this name.
    async save(client, guildID, name, rules, member) {
        const { raidRules, raidRulesVersion } = client.models;
        await client.sequelize.transaction(async (transaction) => {
            let current = await raidRules.findOne({where: {name: name, guildID: guildID}, transaction, lock: true});
            if (current) {
                // Rules from before the history was kept: keep the old text as the first version
                if (!await raidRulesVersion.count({where: {raidRulesID: current.id}, transaction})) {
                    await raidRulesVersion.create({
                        raidRulesID: current.id,
                        guildID: guildID,
                        name: current.name,
                        rules: current.rules,
                        createdAt: current.updatedAt
                    }, {transaction});
                }
                if (current.name === name && current.rules === rules) {
                    return;
                }
                await raidRules.update({name: name, rules: rules}, {where: {id: current.id}, transaction});
            } else {
                current = await raidRules.create({name: name, rules: rules, guildID: guildID}, {transaction});
            }
            await raidRulesVersion.create({
                raidRulesID: current.id,
                guildID: guildID,
                name: name,
                rules: rules,
                memberID: member.id,
                memberName: member.displayName
            }, {transaction});
        });
    }
}
