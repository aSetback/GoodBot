const { ActionRowBuilder , StringSelectMenuBuilder, ModalBuilder, TextInputBuilder } = require("discord.js");
const { SlashCommandBuilder } = require('@discordjs/builders');

let commandData = new SlashCommandBuilder()
    .setName('addrules')
    .setDescription('Add a rule set.');

exports.data = commandData;

exports.run = async (client, interaction) => {
    let modal = new ModalBuilder()
        .setCustomId('sc-modal-addrules')
        .setTitle('Create a Rule');
    let input1 = new TextInputBuilder()
        .setCustomId('name')
        .setLabel('Rules Name')
        .setRequired(true)
        .setMaxLength(255)
        .setStyle('Short');
    let input2 = new TextInputBuilder()
        .setCustomId('rules')
        .setLabel('Rules')
        .setRequired(true)
        // They are posted as one message, which Discord limits to 2000 characters
        .setMaxLength(2000)
        .setStyle('Paragraph');  

    let ActionRow1 = new ActionRowBuilder().addComponents(input1);
    let ActionRow2 = new ActionRowBuilder().addComponents(input2);
    modal.addComponents([ActionRow1, ActionRow2]);

    await interaction.showModal(modal);
}

exports.modalResponse = async (client, interaction) => {
    let name = interaction.fields.getTextInputValue('name').trim();
    let rules = interaction.fields.getTextInputValue('rules');
    if (!name) {
        return interaction.reply({content: 'Please give the rules a name.', ephemeral: true});
    }

    try {
        await client.raidRules.save(client, interaction.guild.id, name, rules, interaction.member);
    } catch (error) {
        console.error('Could not save rules:', error);
        return interaction.reply({content: 'Rules "' + name + '" could not be saved.', ephemeral: true});
    }
    return interaction.reply('Rules "' + name + '" has been updated.');
}
