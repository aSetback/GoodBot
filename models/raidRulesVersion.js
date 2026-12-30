// History of a guild's rule sets (raid_rules): one row for every saved state,
// so the newest row is the current one. Written by /addrules and by the
// website's Raid rules page. Rows are kept when the rule set is deleted
// (action "deleted"), so it can be restored there.
module.exports = (client, Sequelize) => {
    const model = client.sequelize.define('raid_rules_version', {
        raidRulesID: {
            type: Sequelize.INTEGER,
            allowNull: false
        },
        guildID: {
            type: Sequelize.BIGINT(20),
            allowNull: false
        },
        name: {
            type: Sequelize.STRING,
            allowNull: false
        },
        rules: {
            type: Sequelize.TEXT,
            allowNull: false
        },
        // "saved" or "deleted"
        action: {
            type: Sequelize.STRING(16),
            allowNull: false,
            defaultValue: 'saved'
        },
        // Empty for rules from before the history was kept
        memberID: {
            type: Sequelize.BIGINT(20),
            allowNull: true
        },
        memberName: {
            type: Sequelize.STRING,
            allowNull: true
        }
    }, {
        indexes: [{ fields: ['guildID', 'raidRulesID'] }]
    });
    model.sync({alter: true});
    return model;
}
