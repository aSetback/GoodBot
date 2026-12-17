const { SlashCommandBuilder } = require('@discordjs/builders');

// Sets the server's WoW version (stored as the "expansion" setting).  Raids that exist in
// more than one version, like Onyxia, reserve from that version's loot table.
let commandData = new SlashCommandBuilder()
    .setName('wowversion')
    .setDescription('Set which version of WoW this server raids in (picks the soft reserve loot tables).')
    .addStringOption(option =>
        option
            .setName('version')
            .setDescription('WoW version')
            .setRequired(true)
            .addChoices(
                { name: 'Classic', value: 'classic' },
                { name: 'WoW Forever', value: 'forever' },
                { name: 'The Burning Crusade', value: 'tbc' },
                { name: 'Wrath of the Lich King', value: 'wotlk' },
                { name: 'Cataclysm', value: 'cata' },
                { name: 'Mists of Pandaria', value: 'mop' },
            )
    );

exports.data = commandData;

exports.run = async (client, interaction) => {

    if (!interaction.member.permissions.has("ADMINISTRATOR")) {
        return interaction.reply({ content: 'You need the Administrator permission to change the WoW version.', ephemeral: true });
    }

    let version = interaction.options.getString('version');
    let settings = await client.models.settings.findOne({ where: { guildID: interaction.guild.id } });
    if (settings) {
        await client.models.settings.update({ expansion: version }, { where: { id: settings.id } });
    } else {
        await client.models.settings.create({ guildID: interaction.guild.id, expansion: version });
    }

    let content = 'WoW version set to **' + version + '**.';
    if (version == 'forever') {
        content += '\nSoft reserves now use the WoW Forever loot tables: raid types **ONY**, **BD** (The Barrow Deeps) and **HS** (Hyjal Summit).';
    }
    return interaction.reply({ content: content, ephemeral: true });
}
