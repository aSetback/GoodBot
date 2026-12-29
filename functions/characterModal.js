const { ActionRowBuilder, ButtonBuilder, ButtonStyle, LabelBuilder, ModalBuilder, StringSelectMenuBuilder, TextInputBuilder, TextInputStyle } = require("discord.js");

// The character set up modals: a name, plus class and role dropdowns.
//   main/alt = the buttons in the get-started channel (handled by /setup's modalResponse)
//   new      = "New Character" in the raid sign-up menu (handled by signups.createAlt)
//   set      = /set
const TYPES = {
    main: {modalID: 'sc-modal-setup', title: 'Set up your main', nameID: 'mainName', nameLabel: 'Main Character Name'},
    alt: {modalID: 'sc-modal-setup', title: 'Set up your alt', nameID: 'altName', nameLabel: 'Alt Character Name'},
    new: {modalID: 'altModal', title: 'Set Up Alt', nameID: 'altName', nameLabel: 'Character Name'},
    set: {modalID: 'sc-modal-set', title: 'Set class and role', nameID: 'characterName', nameLabel: 'Character Name'}
};

const MAX_NAME_LENGTH = 40;

const CLASSIC = ['druid', 'hunter', 'mage', 'paladin', 'priest', 'rogue', 'shaman', 'warlock', 'warrior'];
// Only the versions offered by /wowversion.  Servers used to be able to type in anything, and
// those values are often wrong or out of date, so any other value gets every class.
const VERSION_CLASSES = {
    classic: CLASSIC,
    forever: CLASSIC,
    tbc: CLASSIC,
    wotlk: [...CLASSIC, 'dk'],
    cata: [...CLASSIC, 'dk'],
    mop: [...CLASSIC, 'dk', 'monk']
};

function createSelect(id, placeholder, options, selected) {
    return new StringSelectMenuBuilder()
        .setCustomId(id)
        .setPlaceholder(placeholder)
        .setRequired(true)
        .addOptions(options.map(option => ({...option, default: option.value.toLowerCase() == selected})));
}

module.exports = {
    classOptions: async (client, guild) => {
        let version = await client.customOptions.get(client, guild, 'expansion');
        let classes = VERSION_CLASSES[version];
        return client.config.classOptions.filter(option => !classes || classes.includes(option.value.toLowerCase()));
    },
    // values = {name, class, role} to fill in, when someone is trying again
    show: async (client, interaction, type, values = {}) => {
        let settings = TYPES[type];
        let nameInput = new TextInputBuilder()
            .setCustomId(settings.nameID)
            .setStyle(TextInputStyle.Short)
            // Older characters can have shorter names, and Discord won't open a modal with a value that's too short
            .setMinLength(type == 'set' ? 1 : 2)
            .setMaxLength(MAX_NAME_LENGTH)
            .setRequired(true);
        if (values.name) {
            nameInput.setValue(values.name.slice(0, MAX_NAME_LENGTH));
        }
        let classOptions = await client.characterModal.classOptions(client, interaction.guild);

        let modal = new ModalBuilder()
            .setCustomId(settings.modalID)
            .setTitle(settings.title)
            .addLabelComponents(
                new LabelBuilder()
                    .setLabel(settings.nameLabel)
                    .setTextInputComponent(nameInput),
                new LabelBuilder()
                    .setLabel('Class')
                    .setStringSelectMenuComponent(createSelect('className', 'Select a Class.', classOptions, values.class)),
                new LabelBuilder()
                    .setLabel('Role')
                    .setStringSelectMenuComponent(createSelect('roleName', 'Select a Role.', client.config.roleOptions, values.role))
            );
        return interaction.showModal(modal);
    },
    read: (client, interaction, type) => {
        return {
            name: client.general.ucfirst(interaction.fields.getTextInputValue(TYPES[type].nameID)),
            class: interaction.fields.getStringSelectValues('className')[0].toLowerCase(),
            role: interaction.fields.getStringSelectValues('roleName')[0].toLowerCase()
        };
    },
    // What's wrong with the submitted character, or false if it's fine
    getError: (client, values, anyName = false) => {
        if (!anyName && !client.set.validName(values.name)) {
            return '**' + values.name + '** is not a valid character name.  Please use only letters, with a space before a last name.';
        }
        if (!client.set.validCombo(values)) {
            let label = (options, value) => (options.find(option => option.value.toLowerCase() == value) || {label: value}).label;
            let roles = client.set.classRoles(values.class).map(role => label(client.config.roleOptions, role));
            return '**' + label(client.config.classOptions, values.class) + '** can\'t be set up as **' + label(client.config.roleOptions, values.role) + '**.  Available roles: ' + roles.join(', ') + '.';
        }
        return false;
    },
    // A modal can't be kept open with an error, so offer a button that opens it again, filled in
    replyError: (interaction, type, values, error) => {
        let customID = ['sc-button-setup-retry', type, values.class, values.role, values.name].join('-');
        let row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(customID.slice(0, 100))
                .setLabel('Try again')
                .setStyle(ButtonStyle.Primary)
        );
        return interaction.reply({content: error + '\nNothing was saved.', ephemeral: true, components: [row]});
    },
    retry: (client, interaction, data) => {
        // The name goes last, since it can have a "-" in it
        let [type, className, role, ...name] = data;
        return client.characterModal.show(client, interaction, type, {class: className, role: role, name: client.general.ucfirst(name.join('-'))});
    }
}
