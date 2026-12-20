module.exports = {
	get: () => {
        var today = new Date();
        var date = today.getFullYear() + '-' + ('0' + (today.getMonth()+1)).slice('-2') + '-' + ('0' + today.getDate()).slice('-2');
        var time = ('0' + today.getHours()).slice('-2') + ":" + ('0' + today.getMinutes()).slice('-2') + ":" + ('0' + today.getSeconds()).slice('-2');
        var dateTime = date+' '+time;
        return dateTime;
    },
    translate: (today) => {
        var date = today.getFullYear() + '-' + ('0' + (today.getMonth()+1)).slice('-2') + '-' + ('0' + today.getDate()).slice('-2');
        var time = ('0' + today.getHours()).slice('-2') + ":" + ('0' + today.getMinutes()).slice('-2') + ":" + ('0' + today.getSeconds()).slice('-2');
        var dateTime = date+' '+time;
        return dateTime;
    },
    // Eastern time with its current abbreviation, eg "2:40 PM EST, 12/20/2026"
    eastern: (date) => {
        date = new Date(date);
        let time = date.toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
        let day = date.toLocaleDateString('en-US', { timeZone: 'America/New_York', month: '2-digit', day: '2-digit', year: 'numeric' });
        return time.replace(/\u202f/g, ' ') + ', ' + day;
    }
}
