// Which group (1, 2, 3...) a raid's signup is in, when one big sign-up is
// split into several raids of the same instance (e.g. 60 sign-ups -> three
// 20-man runs). Set on the website's Groups tab; posted to the raid channel
// by internalApi's /raid/groups/post. One row per assigned signup; a signup
// with no row is unassigned; group 100 is the bench (raidGroups.BENCH).
module.exports = (client, Sequelize) => {
    const model = client.sequelize.define('raid_group', {
        raidID: {
            type: Sequelize.BIGINT(20),
            allowNull: false
        },
        signupID: {
            type: Sequelize.INTEGER,
            allowNull: false
        },
        groupNumber: {
            type: Sequelize.TINYINT(3),
            allowNull: false
        }
    }, {
        indexes: [{ unique: true, fields: ['raidID', 'signupID'] }]
    });
    model.sync({alter: true});
    return model;
}
