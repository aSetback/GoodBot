const Discord = require("discord.js");
const { ActionRowBuilder , ButtonBuilder, PermissionsBitField, EmbedBuilder } = require("discord.js");
const { SlashCommandBuilder } = require('@discordjs/builders');

let commandData = new SlashCommandBuilder()
    .setName('setup')
    .setDescription('Set up GoodBot on your discord.');

exports.data = commandData;
exports.run = async (client, interaction) => {
    let permissions = interaction.channel.permissionsFor(interaction.user);
    if (!permissions.has(PermissionsBitField.Flags.ManageChannels)) {
        return interaction.reply({ephemeral: true, content: client.loc('crosspostNoPermission', "You do not have the correct permissions.")});
    }

    // Create Raid Signups
    let signupCategory = interaction.guild.channels.cache.find(c => c.name == "Raid Signups" && c.type == 4);
    if (!signupCategory) {
        signupCategory = await interaction.guild.channels.create({
            name: 'Raid Signups',
            type: 4
        })
        .catch((e) => {
            return interaction.reply("Command failed 4 - GoodBot does not have permission to create channels on your discord, `/setup` failed.  Please give GoodBot administrator rights and try again.");
        });
    }

    // Create Archives
    let archiveCategory = interaction.guild.channels.cache.find(c => c.name == "Archives" && c.type == 4);
    if (!archiveCategory) {
        archiveCategory = await interaction.guild.channels.create({
            name: 'Archives',
            type: 4
        })
        .catch((e) => {
            return interaction.reply("Command failed 3 - GoodBot does not have permission to create channels on your discord, `/setup` failed.  Please give GoodBot administrator rights and try again.");
        });
    }

    // Create Get Started
    let setupCategory  = interaction.guild.channels.cache.find(c => c.name == "Get Started" && c.type == 4);
    if (!setupCategory) {
        setupCategory = await interaction.guild.channels.create({
            name: 'Get Started',
            type: 4
        })
        .catch((e) => {
            return interaction.reply("Command failed 2 - GoodBot does not have permission to create channels on your discord, `/setup` failed.  Please give GoodBot administrator rights and try again.");
        });
    }

    // Create Setup Channel
    let setupChannel = interaction.guild.channels.cache.find(c => c.name.toLowerCase() == 'get-started-goodbot');
    if (!setupChannel) {
        setupChannel = await interaction.guild.channels.create({
            name: 'Get-Started-GoodBot',
            type: 0
        });
        setupChannel.setParent(setupCategory.id).then((channel) => {
            channel.lockPermissions().catch(console.error);
        }).catch((e) => {});

    }

    let embed = new EmbedBuilder()
        .setTitle('GoodBot Character Setup')
        .setDescription('Please click the "Set Up Main" button to get started setting up your first character.\n\nA form will pop up asking for your character\'s name, class and role.  Fill it in, press "Submit", and your character will be set up.')
        .setColor(0xb00b00)
        .setThumbnail('https://goodbot.me/images/GoodBot.png');

    let buttonRow = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setStyle('Success')
                .setLabel('Set Up Main') 
                .setCustomId('sc-button-setup-main'),
            new ButtonBuilder()
                .setStyle('Danger')
                .setLabel('Set Up Alt') 
                .setCustomId('sc-button-setup-alt'),
        );
    setupChannel.send({ embeds: [embed], components: [buttonRow] });
    
    if (setupCategory && setupChannel) {
        interaction.reply('GoodBot has been set up successfully.');
    }
}

exports.buttonResponse = async (client, interaction, data) => {
    let type = data.shift();
    if (type == 'retry') {
        return client.characterModal.retry(client, interaction, data);
    }
    return client.characterModal.show(client, interaction, type == 'main' ? 'main' : 'alt');
}

exports.modalResponse = async (client, interaction) => {
    let type = interaction.fields.fields.has('mainName') ? 'main' : 'alt';
    let values = client.characterModal.read(client, interaction, type);
    let error = client.characterModal.getError(client, values);
    if (error) {
        return client.characterModal.replyError(interaction, type, values, error);
    }

    let mainID = null;
    if (type == 'alt') {
        let mainCharacter = await client.character.getMainForMember(client, interaction.member);
        if (!mainCharacter) {
            return interaction.reply({content: 'Please set up your main character first!', ephemeral: true});
        }
        if (mainCharacter.name == values.name) {
            return client.characterModal.replyError(interaction, type, values, values.name + ' is already your main character.');
        }
        mainID = mainCharacter.id;
    }

    // Save everything at once, so a character never ends up without a class or role
    await client.character.claim(client, interaction.member, values.name, {mainID: mainID, class: values.class, role: values.role});

    let content = '**' + values.name + '** has been set up as your ' + type + ' (' + client.general.ucfirst(values.class) + ' ' + client.general.ucfirst(values.role) + ').';
    if (type == 'main') {
        await interaction.member.setNickname(values.name).catch((e) => {
            content += "\n\n**Please Note:** Goodbot was unable to change your nickname due to permissions - You will need to change your nickname to match your character name manually.";
        });
    }
    return interaction.reply({content: content, ephemeral: true});
}
