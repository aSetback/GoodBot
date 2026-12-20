// Soft-reserve pages on goodbot.me, and the helpers behind /raidlink, which creates a raid that
// exists only as one of those pages (no Discord channel).
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

const RAID_ALIASES = {
    'KZ': 'KARA',
    'KARAZHAN': 'KARA',
    'GRUUL': 'GL',
    'MAG': 'ML',
    'HYJAL': 'MH',
    'ONYXIA': 'ONY'
};

module.exports = {
    // raids.channelID is NOT NULL, so a raid without a channel stores this.  The website's
    // lib/raidChannel.ts checks for the same value.
    NO_CHANNEL: '0',

    // Not real access control -- the website just declines to resolve a bare raid ID, so this
    // deters casually paging through them.
    url: (raid) => {
        return 'https://goodbot.me/r/' + Buffer.from(raid.id + ':' + raid.memberID).toString('base64url');
    },

    // "kz" => "KARA", "mc + ony" => "MC+ONY"
    raidType: (text) => {
        return text.split('+')
            .map(part => part.trim().toUpperCase())
            .filter(part => part.length)
            .map(part => RAID_ALIASES[part] || part)
            .join('+');
    },

    // Accepts "Dec-26", "12/26" or "2026-12-26" and returns "2026-12-26", or null if it isn't a date.
    // Without a year it's the next time that day comes around.  No text means today.
    // Days are Eastern time, since the server's clock is UTC.
    parseDate: (text, now = new Date()) => {
        let today = new Intl.DateTimeFormat('en-CA', {
            timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit'
        }).format(now);
        if (!text || !text.trim()) {
            return today;
        }
        text = text.trim();

        let year, month, day, match;
        if ((match = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) {
            [year, month, day] = match.slice(1).map(Number);
        } else if ((match = text.match(/^(\d{1,2})[\/-](\d{1,2})$/))) {
            [month, day] = match.slice(1).map(Number);
        } else if ((match = text.match(/^([a-z]{3,9})[\s-]+(\d{1,2})$/i))) {
            month = MONTHS.indexOf(match[1].slice(0, 3).toLowerCase()) + 1;
            day = Number(match[2]);
        } else {
            return null;
        }

        let format = (y) => y + '-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0');
        if (!year) {
            year = Number(today.slice(0, 4));
            if (format(year) < today) {
                year++;
            }
        }

        // Rejects things like Feb-30, which Date would roll over into March
        let check = new Date(Date.UTC(year, month - 1, day));
        if (check.getUTCMonth() != month - 1 || check.getUTCDate() != day) {
            return null;
        }
        return format(year);
    }
};
