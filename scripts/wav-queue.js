// Used over ssh by the goodbot-wav watcher on Dave's PC (see functions/wavQueue.js).
//   node scripts/wav-queue.js claim        -> moves the oldest pending request to working, prints its JSON (or nothing)
//   node scripts/wav-queue.js done <id>    -> reads {"ok":bool,"text":"..."} on stdin, writes the result for GoodBot to post
const fs = require('fs');
const path = require('path');

const QUEUE = path.join(__dirname, '..', 'data', 'wav-queue');
const dir = (d) => path.join(QUEUE, d);
const [command, id] = process.argv.slice(2);

if (command === 'claim') {
    fs.mkdirSync(dir('working'), { recursive: true });
    const pending = fs.existsSync(dir('pending'))
        ? fs.readdirSync(dir('pending')).filter((f) => f.endsWith('.json')).sort()
        : [];
    for (const file of pending) {
        try {
            fs.renameSync(path.join(dir('pending'), file), path.join(dir('working'), file));
        } catch {
            continue;
        }
        process.stdout.write(fs.readFileSync(path.join(dir('working'), file), 'utf8'));
        break;
    }
} else if (command === 'done' && /^\d+$/.test(id || '')) {
    const working = path.join(dir('working'), `${id}.json`);
    const request = JSON.parse(fs.readFileSync(working, 'utf8'));
    const result = JSON.parse(fs.readFileSync(0, 'utf8').replace(/^\uFEFF/, ''));
    const out = { ...request, ok: Boolean(result.ok), text: String(result.text || '').slice(0, 1500) };
    fs.mkdirSync(dir('done'), { recursive: true });
    const tmp = path.join(dir('done'), `${id}.tmp`);
    fs.writeFileSync(tmp, JSON.stringify(out, null, 2));
    fs.renameSync(tmp, path.join(dir('done'), `${id}.json`));
    fs.unlinkSync(working);
} else {
    console.error('usage: wav-queue.js claim | done <id>');
    process.exit(2);
}
