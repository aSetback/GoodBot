const fs = require('fs');
const path = require('path');

// "goodbotwav: <prompt>" in bridged guild chat, from relay.wavUserId only.
// Requests are files in data/wav-queue/pending; a watcher on Dave's PC claims
// them with scripts/wav-queue.js (over ssh), runs Claude's goodbot-wav skill,
// and writes the outcome to data/wav-queue/done, which this module posts back.

const QUEUE = path.join(__dirname, '..', 'data', 'wav-queue');
const DIRS = ['pending', 'working', 'done'].map((d) => path.join(QUEUE, d));
const TRIGGER = /^\s*goodbotwav\s*:\s*([\s\S]+)$/i;
const POLL_MS = 5000;
let started = false;

async function onRelayMessage(client, entry, message) {
    const userId = client.config.relay.wavUserId;
    if (!userId || message.author.id !== userId) return;
    const match = entry.text.match(TRIGGER);
    if (!match) return;

    const request = {
        id: message.id,
        prompt: match[1].trim().slice(0, 500),
        at: new Date().toISOString(),
        channelId: message.channelId,
        messageId: message.id,
        user: entry.name,
    };
    fs.writeFileSync(path.join(QUEUE, 'pending', `${message.id}.json`), JSON.stringify(request, null, 2));
    console.log(`[wavQueue] queued ${message.id}: ${request.prompt}`);
    await message.react('⏳').catch(() => {});
}

async function postResults(relayClient) {
    const doneDir = path.join(QUEUE, 'done');
    for (const file of fs.readdirSync(doneDir).filter((f) => f.endsWith('.json'))) {
        const full = path.join(doneDir, file);
        let result;
        try {
            result = JSON.parse(fs.readFileSync(full, 'utf8'));
        } catch {
            continue; // still being written
        }
        fs.unlinkSync(full);
        try {
            const channel = await relayClient.channels.fetch(result.channelId);
            const message = await channel.messages.fetch(result.messageId).catch(() => null);
            const text = result.ok ? `🎵 ${result.text}` : `❌ goodbotwav failed: ${result.text}`;
            if (message) {
                await message.reactions.cache.get('⏳')?.users.remove(relayClient.user.id).catch(() => {});
                await message.react(result.ok ? '✅' : '❌').catch(() => {});
                await message.reply({ content: text.slice(0, 1900), allowedMentions: { repliedUser: false } });
            } else {
                await channel.send(text.slice(0, 1900));
            }
            console.log(`[wavQueue] posted result for ${result.messageId}: ${text}`);
        } catch (error) {
            console.error('[wavQueue] posting result failed:', error);
        }
    }
}

function run(client) {
    if (started || !client.config.relay?.wavUserId) return;
    started = true;
    DIRS.forEach((d) => fs.mkdirSync(d, { recursive: true }));
    client.relay.listeners.push(onRelayMessage);
    setInterval(() => {
        const relayClient = client.relay.client();
        if (relayClient?.isReady()) postResults(relayClient).catch((e) => console.error('[wavQueue]', e));
    }, POLL_MS);
    console.log('-- wavQueue: listening for goodbotwav requests');
}

module.exports = { run, TRIGGER };
