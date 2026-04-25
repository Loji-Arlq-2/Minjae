const { logMemberRolesUpdate } = require('../utils/logging');
module.exports = { name: 'guildMemberUpdate', async execute(oldMember, newMember) { await logMemberRolesUpdate(oldMember, newMember); } };