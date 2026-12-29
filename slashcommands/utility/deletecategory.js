const { ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, PermissionsBitField } = require("discord.js");
const { SlashCommandBuilder } = require('@discordjs/builders');

let commandData = new SlashCommandBuilder()
    .setName('deletecategory')
    .setDescription('Delete a category full of channels.  Be careful!')
    .addStringOption(option =>
		option
            .setName('category')
			.setDescription('Channel Category')
			.setRequired(true)
			.setAutocomplete(true)
    );

exports.data = commandData;

const isAdmin = (interaction) => interaction.member.permissions.has(PermissionsBitField.Flags.Administrator);
const getCategories = (guild) => [...guild.channels.cache.filter(c => c.type == ChannelType.GuildCategory).values()];
const getChannels = (guild, category) => [...guild.channels.cache.filter(c => c.parentId == category.id).values()];
const countLabel = (count) => count + (count == 1 ? ' channel' : ' channels');

function confirmMessage(category, channels) {
    let names = channels.slice(0, 10).map(c => '#' + c.name).join(', ');
    if (channels.length > 10) {
        names += ' and ' + (channels.length - 10) + ' more';
    }
    let content = 'Are you sure you want to delete the category **' + category.name + '** and the **' + countLabel(channels.length) + '** in it?  This cannot be undone.';
    if (names) {
        content += '\n' + names;
    }
    // The channel count goes in the ID so we can tell if the category changed before "Yes" was pressed
    let buttons = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('sc-button-deletecategory-yes-' + category.id + '-' + channels.length)
            .setLabel('Yes, delete it')
            .setStyle(ButtonStyle.Danger),
        new ButtonBuilder()
            .setCustomId('sc-button-deletecategory-no')
            .setLabel('No')
            .setStyle(ButtonStyle.Secondary)
    );
    return {content: content, components: [buttons]};
}

// Fill in the category option with this server's categories (Discord allows up to 25)
exports.autocomplete = async (client, interaction) => {
    if (!isAdmin(interaction)) {
        return interaction.respond([]);
    }
    let search = interaction.options.getFocused().toLowerCase();
    let choices = getCategories(interaction.guild)
        .filter(c => c.name.toLowerCase().includes(search))
        .sort((a, b) => a.rawPosition - b.rawPosition)
        .slice(0, 25)
        .map(c => {
            let count = ' (' + countLabel(getChannels(interaction.guild, c).length) + ')';
            return {name: c.name.slice(0, 100 - count.length) + count, value: c.id};
        });
    return interaction.respond(choices);
}

exports.run = async (client, interaction) => {
    if (!isAdmin(interaction)) {
        return interaction.reply({content: 'Only server administrators can delete a category.', ephemeral: true});
    }

    // Picking from the list gives us an ID, but a name can still be typed in by hand
    let input = interaction.options.getString('category').trim();
    let categories = getCategories(interaction.guild);
    let matches = categories.filter(c => c.id == input);
    if (!matches.length) {
        matches = categories.filter(c => c.name == input);
    }
    if (!matches.length) {
        return interaction.reply({content: 'The category **' + input + '** could not be found.', ephemeral: true});
    }
    if (matches.length > 1) {
        return interaction.reply({content: 'There is more than one category named **' + input + '**.  Please pick one from the list instead.', ephemeral: true});
    }

    return interaction.reply({...confirmMessage(matches[0], getChannels(interaction.guild, matches[0])), ephemeral: true});
}

exports.buttonResponse = async (client, interaction, data) => {
    let [answer, categoryID, confirmedCount] = data;
    if (answer != 'yes') {
        return interaction.update({content: 'Nothing was deleted.', components: []});
    }
    if (!isAdmin(interaction)) {
        return interaction.update({content: 'Only server administrators can delete a category.', components: []});
    }

    let category = getCategories(interaction.guild).find(c => c.id == categoryID);
    if (!category) {
        return interaction.update({content: 'That category no longer exists.', components: []});
    }
    let channels = getChannels(interaction.guild, category);
    if (channels.length != confirmedCount) {
        let confirm = confirmMessage(category, channels);
        return interaction.update({...confirm, content: 'The channels in this category have changed.  ' + confirm.content});
    }

    // Removes the buttons, so this can't be started twice
    await interaction.update({content: 'Deleting **' + category.name + '** (' + countLabel(channels.length) + ') ...', components: []});
    client.log.write(client, interaction.member, interaction.channel, 'Delete Category: ' + category.name + ' (' + countLabel(channels.length) + ')');

    // Leave the channel we're replying in until last
    channels.sort((a, b) => (a.id == interaction.channelId) - (b.id == interaction.channelId));
    let failed = [];
    for (const channel of channels) {
        try {
            await channel.delete();
        } catch (error) {
            console.error('Could not delete channel ' + channel.name + ':', error);
            failed.push('#' + channel.name + ' (' + error.message + ')');
        }
    }

    let result;
    if (failed.length) {
        // Keep the category, so the channels that are left stay together
        result = 'Deleted ' + (channels.length - failed.length) + ' of ' + countLabel(channels.length) + '.  The category **' + category.name + '** was kept, because these could not be deleted:\n' + failed.join('\n');
    } else {
        try {
            await category.delete();
            result = 'Deleted the category **' + category.name + '** and ' + countLabel(channels.length) + '.';
        } catch (error) {
            console.error('Could not delete category ' + category.name + ':', error);
            result = 'Deleted ' + countLabel(channels.length) + ', but not the category **' + category.name + '**: ' + error.message;
        }
    }
    // This fails if the channel the command was used in is one of those deleted
    return interaction.editReply({content: result.slice(0, 2000)}).catch(console.error);
}
