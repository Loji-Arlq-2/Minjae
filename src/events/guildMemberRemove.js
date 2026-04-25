const { logMemberLeave } = require('../utils/logging');
module.exports = { name: 'guildMemberRemove', async execute(member) { await logMemberLeave(member); } };