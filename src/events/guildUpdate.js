const { logGuildUpdate } = require('../utils/logging');
module.exports = { name: 'guildUpdate', async execute(oldGuild, newGuild) { await logGuildUpdate(oldGuild, newGuild); } };