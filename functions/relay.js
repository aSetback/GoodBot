const { Client, GatewayIntentBits, Events } = require('discord.js');

// GoodBot Relay: a second, small Discord application that reads in-game guild
// chat bridged into Discord. GoodBot itself is in 500+ servers, so the
// privileged Message Content intent would need Discord's review; the relay app
// sits only in our own server(s), under the 100-server mark, so the intent is
// a plain toggle in the Developer Portal.
//
// config.json:
//   "relay": {
//     "token": "<relay bot token>",
//     "channels": ["<bridge channel id>", ...],
//     "logMessages": true
//   }
// With no token the relay stays off.

const RECENT_LIMIT = 200;
const recent = [];
let relayClient = null;

// Bridges post either through a webhook named after the player, or as their own
// bot user with the name in the text ("**Name**: hi", "[Name]: hi", "Name: hi")
// or in an embed. Returns { name, text }.
function parse(message) {
    let text = message.content || '';
    const embed = message.embeds?.[0];
    if (!text && embed) {
        text = embed.description || embed.title || '';
        if (embed.author?.name) return { name: embed.author.name, text };
    }

    // The WoW guild-chat integration posts as each player's own linked Discord
    // account, so a human author already is the speaker: don't parse "Name:".
    if (message.webhookId || !message.author.bot) {
        return { name: message.member?.displayName || message.author.username, text };
    }

    const m = text.match(/^\s*(?:\*\*|__)?\[?([^\]\n:*_]{1,32}?)\]?(?:\*\*|__)?\s*:\s+([\s\S]*)$/);
    if (m) return { name: m[1].trim(), text: m[2] };
    return { name: message.member?.displayName || message.author.username, text };
}

async function handle(client, message) {
    const cfg = client.config.relay;
    if (!cfg.channels?.includes(message.channelId)) return;
    if (message.author.id === relayClient.user.id) return;

    const { name, text } = parse(message);
    const entry = {
        at: message.createdAt.toISOString(),
        guildId: message.guildId,
        channelId: message.channelId,
        messageId: message.id,
        name,
        text,
        viaWebhook: Boolean(message.webhookId),
    };
    recent.push(entry);
    if (recent.length > RECENT_LIMIT) recent.shift();
    if (cfg.logMessages !== false) console.log(`[relay] ${name}: ${text}`);

    // Hook for whatever guild chat should trigger (sounds, commands, logging).
    for (const listener of module.exports.listeners) {
        try {
            await listener(client, entry, message);
        } catch (error) {
            console.error('[relay] listener failed:', error);
        }
    }
}

function run(client) {
    const cfg = client.config.relay;
    if (!cfg?.token) {
        console.log('-- Relay: no relay.token in config.json, not starting');
        return;
    }
    if (relayClient) return;

    relayClient = new Client({
        intents: [
            GatewayIntentBits.Guilds,
            GatewayIntentBits.GuildMessages,
            GatewayIntentBits.MessageContent,
        ],
    });
    relayClient.once(Events.ClientReady, (c) => {
        console.log(`-- Relay: logged in as ${c.user.tag}, watching ${(cfg.channels || []).length} channel(s) in ${c.guilds.cache.size} server(s)`);
    });
    relayClient.on(Events.MessageCreate, (message) => {
        handle(client, message).catch((error) => console.error('[relay] handle failed:', error));
    });
    relayClient.on(Events.Error, (error) => console.error('[relay] client error:', error));
    relayClient.login(cfg.token).catch((error) => {
        console.error('[relay] login failed (is Message Content Intent enabled for the relay app?):', error.message);
        relayClient = null;
    });
}

module.exports = {
    run,
    parse,
    recent: () => recent.slice(),
    client: () => relayClient,
    listeners: [],
};
