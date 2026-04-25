const { logInviteDelete } = require('../utils/logging');
module.exports = { name: 'inviteDelete', async execute(invite) { await logInviteDelete(invite); } };