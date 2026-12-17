module.exports = {
    getUnsigned: async function(client, newRaid, oldRaid) {
        
        // A player is the same person across raids if they share a main (an alt
        // and its main share the main's ID) or the characters have the same owner.
        // (Comparing mainIDs directly matched every pair of characters without a
        // main -- null == null -- and missed an alt on one raid vs. its main on the other.)
        let mainKey = (signup) => signup.character ? String(signup.character.mainID || signup.character.id) : 'player:' + signup.player.toLowerCase();
        let ownerKey = (signup) => signup.character && signup.character.memberID ? String(signup.character.memberID) : null;

        let signedMains = new Set(newRaid.signups.map(mainKey));
        let signedOwners = new Set(newRaid.signups.map(ownerKey).filter(owner => owner));

        let unsigned = [];
        let seen = new Set();
        oldRaid.signups.forEach((signup) => {
            let main = mainKey(signup);
            let owner = ownerKey(signup);
            if (signedMains.has(main) || (owner && signedOwners.has(owner))) {
                return;
            }
            let person = owner || main;
            if (seen.has(person)) {
                return;
            }
            seen.add(person);
            unsigned.push(signup.character ? signup.character.name : signup.player);
        });
        return unsigned;
    },
    makeList: async function(client, guild, list) {
        let mentionText = '';
        let noMatch = [];

        for (key in list) {
            let character = list[key];
            let search = character.toLowerCase();
            let characterData = await client.models.character.findOne({where: {name: search, guildID: guild.id}});
            let memberID, member;

            if (characterData && characterData.pingID) {
                memberID = characterData.pingID;
            } else {
                // Retrieve the name of their main, or the current character name if no main is found
                let main = await client.notify.getMain(client, guild, search);

                // Attempt to retrieve the member
                main = main.toLowerCase();
                member = await client.notify.findUser(client, guild, main);

                // Maybe they're not cached .. let's try fetching them.
                if (!member) {
                    await guild.members.fetch({ query: main, limit: 10});
                    member = await client.notify.findUser(client, guild, main);
                }

                // No Discord name matches the character (eg. character "Ravix" for member
                // "Ravix Fourhorn") -- fall back to the Discord ID recorded on the character,
                // as long as that person is still in this server.
                if (!member && characterData && characterData.memberID) {
                    member = await guild.members.fetch(String(characterData.memberID)).catch(() => null);
                }

                if (member) {
                    memberID = member.id;
                }

                // Update the character model with the discord member ID for this user.
                if (member && characterData) {
                    client.models.character.update({ pingID: member.id }, {
                        where: {
                            id: characterData.id
                        }
                    });
                }
            }

            if (memberID) {
                mentionText += '<@' + memberID + '> ';
            } else {
                noMatch.push(character);
            }
        }

        if (noMatch.length) 
            mentionText += '\n' + 'Could not find: ' + noMatch.join(', ');

        return mentionText;
    },
    findUser: async (client, guild, search) => {
        let promise = new Promise(async (resolve, reject) => {
            // Try to find by nickname first
            var member = await guild.members.cache.find((member) => (member.nickname && member.nickname.toLowerCase() == search));

            // if you can't find by nickname, check username
            if (!member) {
                member = await guild.members.cache.find(member => member.user.username.toLowerCase() == search);
            }

            resolve(member);
        });
        return promise;
    },
    getMain: (client, guild, search) => {
        let promise = new Promise((resolve, reject) => {
            client.models.character.findOne({where: {name: search, guildID: guild.id}}).then((character) => {
                if (character && character.mainID) {
                    client.models.character.findOne({where: {id: character.mainID}}).then((main) => {
                        resolve(main.name);
                    });
                } else {
                    resolve(search);
                }
            });
        });
        return promise;
    }
}

