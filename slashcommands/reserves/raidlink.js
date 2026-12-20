const { SlashCommandBuilder } = require('@discordjs/builders');

let commandData = new SlashCommandBuilder()
    .setName('raidlink')
    .setDescription('Create a soft reserve list on goodbot.me without making a raid channel.')
    .addStringOption(option =>
        option
            .setName('raid')
            .setDescription('What instance are you raiding?  (eg, ony or mc+ony)')
            .setRequired(true)
    )
    .addStringOption(option =>
        option
            .setName('date')
            .setDescription('Raid date (eg, Dec-26) -- defaults to today')
            .setRequired(false)
    )
    .addStringOption(option =>
        option
            .setName('name')
            .setDescription('Raid name')
            .setRequired(false)
            .setMaxLength(100)
    );

exports.data = commandData;

exports.run = async (client, interaction) => {
    if (!interaction.guild) {
        return interaction.reply({content: 'This command can only be used in a server.', ephemeral: true});
    }
    if (!client.permission.manageChannel(interaction.member, interaction.channel)) {
        return interaction.reply({content: 'Unable to complete command -- you do not have permission to manage this channel.', ephemeral: true});
    }

    let date = client.reserveLink.parseDate(interaction.options.getString('date'));
    if (!date) {
        return interaction.reply({content: 'I couldn\'t read that date.  Please use a format like `Dec-26`.', ephemeral: true});
    }

    // Without loot to choose from, the list would be useless
    let raidType = client.reserveLink.raidType(interaction.options.getString('raid'));
    let raidKeys = await client.reserves.itemRaidKeys(client, {raid: raidType, guildID: interaction.guild.id});
    let missing = !raidKeys.length;
    for (const key of raidKeys) {
        if (!await client.models.reserveItem.findOne({where: {raid: key}})) {
            missing = true;
        }
    }
    if (missing) {
        return interaction.reply({
            content: 'I don\'t have a loot table for **' + raidType + '** in this server\'s WoW version.  '
                + 'Check the raid\'s abbreviation (eg, `ony`), or change the version with `/wowversion`.',
            ephemeral: true
        });
    }

    let raid = await client.models.raid.create({
        name: interaction.options.getString('name') || raidType,
        raid: raidType,
        date: date,
        color: '#02a64f',
        softreserve: true,
        channelID: client.reserveLink.NO_CHANNEL,
        guildID: interaction.guild.id,
        memberID: interaction.user.id
    });

    return interaction.reply({
        content: 'Soft reserves for **' + raid.name + '** (' + date + '): ' + client.reserveLink.url(raid)
            + '\nSign in with Discord, add your character, and pick your item.',
        // The raid name is free text, so don't let it ping anyone
        allowedMentions: {parse: []}
    });
}
