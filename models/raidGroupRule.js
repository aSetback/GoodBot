// Per-guild rules the website's suggested groups follow: "together" (e.g.
// two players who like to tank together) or "apart" (two players to keep in
// different groups). Players are matched by character name, case ignored.
module.exports = (client, Sequelize) => {
    const model = client.sequelize.define('raid_group_rule', {
        guildID: {
            type: Sequelize.BIGINT(20),
            allowNull: false
        },
        kind: {
            type: Sequelize.STRING(16),
            allowNull: false
        },
        playerA: {
            type: Sequelize.STRING,
            allowNull: false
        },
        playerB: {
            type: Sequelize.STRING,
            allowNull: false
        },
        memberID: {
            type: Sequelize.BIGINT(20),
            allowNull: false
        }
    }, {
        indexes: [{ fields: ['guildID'] }]
    });
    model.sync({alter: true});
    return model;
}
