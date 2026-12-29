const { SlashCommandBuilder } = require('@discordjs/builders');

let commandData = new SlashCommandBuilder()
    .setName('set')
    .setDescription('Set a character\'s class and role.')
    .addStringOption(option =>
		option
            .setName('character')
			.setDescription('input')
			.setRequired(true)
    );

exports.data = commandData;

exports.run = async (client, interaction) => {
    let name = client.general.ucfirst(interaction.options.getString('character'));
    let character = await client.character.get(client, name, interaction.guild.id);
    return client.characterModal.show(client, interaction, 'set', {
        name: name,
        class: character && character.class ? character.class.toLowerCase() : null,
        role: character && character.role ? character.role.toLowerCase() : null
    });
}

exports.modalResponse = async (client, interaction) => {
    let values = client.characterModal.read(client, interaction, 'set');
    let character = await client.character.get(client, values.name, interaction.guild.id);
    // Characters from before names were checked can still be changed
    let error = client.characterModal.getError(client, values, !!character);
    if (error) {
        return client.characterModal.replyError(interaction, 'set', values, error);
    }

    if (character) {
        // memberID is the character's owner - editing someone else's character doesn't take it over
        await client.models.character.update({class: values.class, role: values.role}, {where: {id: character.id}});
    } else {
        await client.character.claim(client, interaction.member, values.name, {class: values.class, role: values.role});
    }

    return interaction.reply({content: '**' + values.name + '** has been set as a ' + client.general.ucfirst(values.class) + ' ' + client.general.ucfirst(values.role) + '.', ephemeral: true});
}
