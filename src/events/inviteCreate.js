const { logInviteCreate } = require('../utils/logging');
module.exports = { name: 'inviteCreate', async execute(invite) { await logInviteCreate(invite); } };