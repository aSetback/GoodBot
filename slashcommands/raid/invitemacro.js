const { SlashCommandBuilder } = require('@discordjs/builders');

let commandData = new SlashCommandBuilder()
    .setName('invitemacro')
    .setDescription('Get an invite macro DM.')
    .addIntegerOption(option =>
        option.setName('group')
            .setDescription('Only players in this group (set on the website\'s Groups tab).')
            .setMinValue(1)
            .setMaxValue(20)
            .setRequired(false));
    
exports.data = commandData;

exports.run = async (client, interaction) => {

    // Get our raid information
    let raid = await client.raid.get(client, interaction.channel);
    // Make sure this is actually a raid!
    if (!raid) {
        return interaction.reply({content:'This must be used in a raid channel.', ephemeral: true});
    }

    let group = interaction.options.getInteger('group');
    let list;
    if (group) {
        let ids = await client.raidGroups.groupSignupIDs(client, raid.id, group);
        if (!ids) {
            return interaction.reply({content: 'This raid has no group ' + group + '.', ephemeral: true});
        }
        list = raid.signups.filter(signup => signup.signup == 'yes' && ids.has(String(signup.id)));
    } else {
        list = raid.signups.filter(signup => signup.confirmed == 1);
    }

    let macros = client.raidGroups.inviteMacros(list.map(signup => signup.player));
    for (const macro of macros) {
        await interaction.member.send("```lua\n" + macro + "```");
    }
    return interaction.reply({content:'Invite macros sent.', ephemeral: true});
}
