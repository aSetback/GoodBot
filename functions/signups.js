const { ActionRowBuilder , StringSelectMenuBuilder, ModalBuilder, TextInputBuilder, SelectInputBuilder } = require("discord.js");
const { Op } = require('sequelize');

module.exports = {
    createAlt: async (client, interaction) => {
        let charName = interaction.fields.getTextInputValue('altName');
        let className = interaction.fields.getTextInputValue('className');
        let roleName = interaction.fields.getTextInputValue('roleName');

        if (charName.length < 3) {
            return interaction.reply({content: '"' + charName + '" is not a valid character name.', ephemeral: true});
        }

        let characterClass = await client.set.characterClass(client, interaction.guild, interaction.member, charName, className);
        if (!characterClass) {
            return interaction.reply({content: className + ' is not a valid class.', ephemeral: true});
        }
        
        let characterRole = await client.set.characterRole(client, interaction.guild, interaction.member, charName, roleName);
        if (!characterRole) {
            return interaction.reply({content: roleName + ' is not a valid role.', ephemeral: true});
        }

        let mainCharacter = await client.character.getMainForMember(client, interaction.member);
        if (!mainCharacter) {
            return interaction.reply({content: 'Please set up your main character first!', ephemeral: true});
        }
        if (mainCharacter.name == client.general.ucfirst(charName)) {
            return interaction.reply({content: mainCharacter.name + ' is already your main character.', ephemeral: true});
        }

        let altCharacter = await client.character.claim(client, interaction.member, charName, {mainID: mainCharacter.id});
        client.signups.selectAlt(client, interaction, altCharacter.id);
    },
    altModal: async (client, interaction) => {
        let altModal = new ModalBuilder()
            .setCustomId('altModal')
            .setTitle('Set Up Alt');
        let nameInput = new TextInputBuilder()
            .setCustomId('altName')
            .setLabel('Character Name')
            .setStyle('Short');
        let classInput = new TextInputBuilder()
            .setCustomId('className')
            .setLabel('Class')
            .setStyle('Short');
        let roleInput = new TextInputBuilder()
            .setCustomId('roleName')
            .setLabel('Role (Tank, Healer, Caster, DPS)')
            .setStyle('Short');

        let ActionRow1 = new ActionRowBuilder().addComponents(nameInput);
        let ActionRow2 = new ActionRowBuilder().addComponents(classInput);
        let ActionRow3 = new ActionRowBuilder().addComponents(roleInput);
        altModal.addComponents([ActionRow1, ActionRow2, ActionRow3]);
        
        await interaction.showModal(altModal);
    },
    selectAlt: async (client, interaction, altID) => {
        let main = await client.character.getMainForMember(client, interaction.member);
        if (!main) {
            return interaction.reply({content: 'Please set up your main character first!', ephemeral: true});
        }
        let mainName = main.name;
        let alts = await client.character.getAlts(client, main);
        let raid = await client.raid.get(client, interaction.channelId);
        let whereStatement = [{'player': mainName, 'raidID': raid.id}];
        for (key in alts) {
           let alt = alts[key]; 
            whereStatement.push({'player': alt.name, 'raidID': raid.id});
        }

        let signup = await client.models.signup.findOne({ where: {[Op.or]: whereStatement}, order: [['createdAt', 'DESC']], group: ['player']});
        let characterId = altID ? altID : interaction.values[0];
        let character = await client.models.character.findOne({ where: {id: characterId}});
        
        if (signup) {
            let record = {'player': character.name, 'characterID': character.id};
            // A role picked for the previous character doesn't carry over
            if (String(signup.characterID) !== String(character.id)) {
                record.role = null;
            }
            client.models.signup.update(record, {
                where: {
                    id: signup.id,                
                }
            }).then(() => {
                client.log.write(client, interaction.member, interaction.channel, 'Swap to Alt: ' + mainName + ' => ' + character.name);

                // Update embed
                client.embed.update(client, interaction.channel);
            });
        }

        return interaction.reply({content: 'Your signup has been changed to ' + character.name + ' (' + character.role + ').  To play a different role, select it in the role menu.', ephemeral: true});
    },
    createRoleSelect: () => {        
        let roleSelect = new StringSelectMenuBuilder();
        roleSelect.addOptions([{
            label: 'Tank',
            value: 'tank',
            description: 'Tank (eg Protection, Blood, Feral)'
        },
        {
            label: 'Caster',
            value: 'caster',
            description: 'Caster DPS (eg Balance, Elemental, Shadow)'
        },
        {
            label: 'Healer',
            value: 'healer',
            description: 'Healer (eg Holy, Restoration)'
        },
        {
            label: 'DPS',
            value: 'dps',
            description: 'Non-caster DPS (eg Enhancement, Feral, Fury)'
        }]);
        roleSelect.setCustomId('roleSelect')
            .setPlaceholder("Select a role.");
        let roleRow = new ActionRowBuilder().addComponents(roleSelect);
        return {'content': `You can change your current role by selecting a different option.`, ephemeral: true, components: [roleRow]};
    },
    signupReply: async (client, interaction) => {
        client.embed.update(client, interaction.channel);
        
        // Verify the player has a character
        let main = await client.character.getForMember(client, interaction.member);

        if (!main) {
            return false;
        }
        let playerName = main.name;

        let roleSelect = client.signups.createRoleSelect();
        await interaction.reply(roleSelect);

        let altSelect = new StringSelectMenuBuilder();
        altSelect.setCustomId('altSelect')
            .setPlaceholder("Select a character.");

        // Character doesn't exist, evidently.
        if (main.mainID) {
            main = await client.character.getByID(client, main.mainID);
        }
        let alts = await client.character.getAlts(client, main);

        for (key in alts) {
            let alt = alts[key];
            altSelect.addOptions([{
                label: alt.name,
                description: client.general.ucfirst(alt.class) + ' ' + client.general.ucfirst(alt.role),
                value: alt.id.toString()
            }]);
        }

        altSelect.addOptions([{
            label: 'New Character',
            description: 'Set up a new character for raid sign-ups.',
            value: 'new'
        }]);
        
        const messageRow = new ActionRowBuilder().addComponents(altSelect);
        return interaction.followUp({content: `You have signed up for this raid as ${playerName}.  Would you like to change signup to an alt?`, ephemeral: true, components: [messageRow]});
    },
    roleChange: async function(client, interaction) {
        let role = interaction.values[0];
        let main = await client.character.getMainForMember(client, interaction.member);
        if (!main) {
            return interaction.reply({content: `An error has occurred, unable to change your role.`, ephemeral: true});
        }
        let mainName = main.name;
        let alts = await client.character.getAlts(client, main);
        let raid = await client.raid.get(client, interaction.channelId);
        let whereStatement = [{'player': mainName, 'raidID': raid.id}];
        for (key in alts) {
           let alt = alts[key]; 
            whereStatement.push({'player': alt.name, 'raidID': raid.id});
        }
        let signup = await client.models.signup.findOne({ where: {[Op.or]: whereStatement}, order: [['createdAt', 'DESC']], group: ['player']});
        if (signup) {
            await client.models.signup.update({role: role}, {where: {id: signup.id}});
            client.embed.update(client, interaction.channel);
            return interaction.reply({content: `Your role has been changed to **${role}**.`, ephemeral: true});
        } else {
            return interaction.reply({content: `An error has occurred, unable to change your role.`, ephemeral: true});
        }
    },
	set: async function(client, raid, character, type, interaction) {
        let userID = interaction.user.id;

        type = type.substr(0, 1).toLowerCase();
        if (type == '+' || type == 'y') { type = 'yes'}
        if (type == '-' || type == 'n') { type = 'no'}
        if (type == 'm') { type = 'maybe'}

        let characterName = client.general.ucfirst(character);

        if (!raid) {
            return {result: -1, msg: "This can only be used in a sign-up channel."};
        }

        // Locked raid handling
        if (raid.locked) {
            return {result: -1, msg: "This raid is locked -- sign-ups can no longer be modified."};
        }
        
        // Check to make sure class & role is set
        character = await client.character.get(client, characterName, interaction.guild.id);
        
        // Check if the player is valid
        if (!client.set.validName(characterName)) {
            let playerMessage = 'Unable to sign up "' + characterName + '" for this raid.  Please set your in-game name using +nick first.';
            return {result: -1, msg: playerMessage};
        }

        // Verify character exists
        if (!character) {
            let playerMessage = 'You have not set up a character yet -- please use the get-started-goodbot channel.';
            return {result: -1, msg: playerMessage};
        }

        // Verify class is set
        if (!character.class) {
            let playerMessage = 'Unable to sign up "' + characterName + '" for this raid, character\'s class is not set.';
            return {result: -1, msg: playerMessage};
        }

        // Verify role is set
        if (!character.role) {
            let playerMessage = 'Unable to sign up "' + characterName + '" for this raid, character\'s role is not set.';
            return {result: -1, msg: playerMessage};
        }

        // Verify the player class & role is valid
        if (!client.set.validCombo(character)) {
            let playerMessage = 'Could not sign  "' + characterName + '" for this raid, ' + character.class + '/' + character.role + ' is not a valid combination.';
            return {result: -1, msg: playerMessage};
        }

        // Check if the player is already signed up on a character
        let main = character;
        
        // If main.mainID is set, this is an alt.  Retrieve the actual main.
        if (character.mainID) {
            main = await client.character.getByID(client, main.mainID);
        }
        let alts = await client.character.getAlts(client, main);

        // Generate a where statement to see if this player is already signed up
        let whereStatement = [{'player': main.name, 'raidID': raid.id}];
        for (key in alts) {
           let alt = alts[key]; 
            whereStatement.push({'player': alt.name, 'raidID': raid.id});
        }

        let signup = await client.models.signup.findOne({ where: {[Op.or]: whereStatement}, order: [['createdAt', 'DESC']], group: ['player']});

        // Generate our record
        let record = {
            'player': characterName,
            'signup': type,
            'raidID': raid.id,
            'characterID': character.id,
            'channelID': raid.channelID,
            'guildID': raid.guildID,
            'memberID': userID
        };

        // A role picked for another character doesn't carry over
        if (signup && String(signup.characterID) !== String(character.id)) {
            record.role = null;
        }

        // if signup exists, modify existing signup, otherwise create a new signup
        if (signup) {
            client.models.signup.update(record, {
                where: {
                    id: signup.id,                
                }
            })
        } else {
            signup = await client.models.signup.findOne({ where: {'player': characterName, 'raidID': raid.id}, order: [['createdAt', 'DESC']], group: ['player']});
        }

        if (!signup) {
            await client.models.signup.create(record);
        } else {
            await client.models.signup.update(record, {
                where: {
                    id: signup.id
                }
            });
        }

        return {result: 1};
    },
    remove(client, raidID, characterName) {
        let promise = new Promise((resolve, reject) => {
            client.models.signup.findOne({where: {player: characterName, raidID: raidID}}).then(async (signup) => {
                // Only delete the sign-up if it exists.
                if (signup) {
                    await client.models.raidReserve.destroy({ where: {signupID: signup.id}});
                    client.models.signup.destroy({ where: {raidID: raidID, player: characterName}}).then(() => {
                        resolve(true);
                    });
                } else {
                    resolve(false);
                }
            });
        });
        return promise;
    },
    confirm: async (client, raidID, characterName) => {
        let record = {
            confirmed: true
        };
        let signup = await client.models.signup.findOne({where: {player: characterName, raidID: raidID, signup: 'yes'}});
        if (signup) {
            await client.models.signup.update(record, {
                where: {
                    id: signup.id
                }
            });
        }
        return signup;
    },
    unconfirm(client, raidID, characterName) {
        let promise = new Promise((resolve, reject) => {
            let record = {
                confirmed: false
            };
            client.models.signup.findOne({where: {player: characterName, raidID: raidID}}).then((signup) => {
                if (!signup) {
                    resolve(false);
                } else {
                    client.models.signup.update(record, {
                        where: {
                            id: signup.id
                        }
                    }).then((rows) => {
                        resolve(true);
                    });
                }
            });
        });
        return promise;
    },
    getSignups(client, raid) {
        let promise = new Promise((resolve, reject) => {
            let includes = [
                { model: client.models.character, as: 'character', foreignKey: 'characterID' }
            ];

            client.models.signup.findAll({ where: {'raidID': raid.id}, include: includes }).then((signups) => {
                resolve(signups);
            });
        });
        return promise;
    },
    getConfirmed(client, raid) {
        let promise = new Promise((resolve, reject) => {
            client.models.signup.findAll({ where: {'raidID': raid.id, confirmed: 1}}).then((signups) => {
                resolve(signups);
            });
        });
        return promise;
    },
    unsigned: async (client, interaction, args) => {
       	// This can't be used via DM
        if (!interaction.guild) {
            return false;
        }

        // Check permissions on the category
        if (!client.permission.manageChannel(interaction.member, interaction.channel)) {
            return false;
        }	

        // Determine type
        let type = args.shift();
        let oldRaidChannel = type;
        if (type == 'confirmed') {
            oldRaidChannel = args.shift();
        } 

        // Check for required parameter
        if (!oldRaidChannel) {
            return false;
        }

        // Pull discord.js object
        oldChannel = await client.general.getChannel(oldRaidChannel, interaction.guild);

        // Check that the channel exists
        if (!oldChannel) {
            return false;
        }

        // Retrieve our old raid & our current raid
        let oldRaid = await client.raid.get(client, oldChannel);
        let newRaid = await client.raid.get(client, interaction.channel);
        
        // Set up vars
        let unsigned = [];

        // Filter if necessary
        let signups = oldRaid.signups;
        if (type == 'confirmed') {
            signups = signups.filter(s => s.confirmed == 1);
        }

        // Loop through and check if each player is signed up
        signups.forEach((signup) => {
            if (signup.character && !newRaid.signups.find(s => s.character.id == signup.character.id)) {
                unsigned.push(signup.character.name);
            }
        });

        // Do player/alt looks-ups
        let mentions = await client.notify.makeList(client, interaction.guild, unsigned);

        // Send message
        if (mentions.length) {
            interaction.channel.send("Players who were signed up for " + `${oldChannel}` + ": ");
            interaction.channel.send(mentions);
        } else {
            interaction.channel.send('All players are currently signed up.');
        }

    }

}