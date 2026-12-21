const { SlashCommandBuilder } = require('@discordjs/builders');
const { AttachmentBuilder } = require('discord.js');

let commandData = new SlashCommandBuilder()
    .setName('gargul')
    .setDescription('Export this raid\'s soft reserves as a Gargul import string.')
    .addIntegerOption(option =>
        option.setName('group')
            .setDescription('Only players in this group (set on the website\'s Groups tab).')
            .setMinValue(1)
            .setMaxValue(20)
            .setRequired(false));

exports.data = commandData;

exports.run = async (client, interaction) => {
    let raid = await client.raid.get(client, interaction.channel);
    if (!raid) {
        return interaction.reply({content: 'This command is only usable from a raid channel.', ephemeral: true});
    }
    if (!raid.softreserve) {
        return interaction.reply({content: 'Soft reserve is not currently enabled for this raid.', ephemeral: true});
    }
    await interaction.deferReply({ephemeral: true});

    let group = interaction.options.getInteger('group');
    let groupIDs = null;
    if (group) {
        groupIDs = await client.raidGroups.groupSignupIDs(client, raid.id, group);
        if (!groupIDs) {
            return interaction.editReply('This raid has no group ' + group + '.');
        }
    }

    let includes = [
        {model: client.models.signup, as: 'signup', foreignKey: 'signupID'},
        {model: client.models.reserveItem, as: 'item', foreignKey: 'reserveItemID'},
    ];
    let raidReserves = await client.models.raidReserve.findAll({where: {raidID: raid.id}, include: includes});

    let rows = [];
    let missingItemID = [];
    let classCache = {};
    for (const reserve of raidReserves) {
        // Same rule as /reservelist: only players signed up as 'yes'
        if (!reserve.signup || reserve.signup.signup != 'yes' || !reserve.item) {
            continue;
        }
        if (groupIDs && !groupIDs.has(String(reserve.signupID))) {
            continue;
        }
        if (!parseInt(reserve.item.itemID)) {
            missingItemID.push(reserve.item.name);
            continue;
        }
        let player = reserve.signup.player;
        if (!(player in classCache)) {
            let character = reserve.signup.characterID
                ? await client.character.getByID(client, reserve.signup.characterID)
                : await client.character.get(client, player, raid.guildID);
            classCache[player] = character ? character.class : null;
        }
        rows.push({player: player, class: classCache[player], itemID: reserve.item.itemID});
    }

    if (!rows.length) {
        return interaction.editReply('There are no soft reserves to export for this raid.');
    }

    let exportString = client.reserves.gargulExport({
        id: 'goodbot-' + raid.id + (group ? '-g' + group : ''),
        url: 'https://discord.com/channels/' + interaction.guild.id + '/' + interaction.channel.id,
        createdAt: Math.floor(new Date(raid.createdAt).getTime() / 1000) || 0
    }, rows);

    let players = new Set(rows.map(row => row.player.toLowerCase())).size;
    let label = interaction.channel.name + (group ? ' group ' + group : '');
    let content = 'Gargul soft-reserve import for **' + label + '** (' + players + ' players, ' + rows.length + ' reserves).\n'
        + 'In game: `/gl softres` → Import, then paste the string.';
    if (missingItemID.length) {
        content += '\nSkipped (no item ID on file): ' + [...new Set(missingItemID)].join(', ');
    }

    // Discord caps messages at 2000 characters: send long strings as a file
    let files = [];
    if (content.length + exportString.length + 10 <= 2000) {
        content += '\n```\n' + exportString + '\n```';
    } else {
        files.push(new AttachmentBuilder(Buffer.from(exportString, 'utf8'), {name: 'gargul-' + interaction.channel.name + (group ? '-group' + group : '') + '.txt'}));
        content += '\nThe string is attached (too long for a message).';
    }

    return interaction.editReply({content: content, files: files});
}
