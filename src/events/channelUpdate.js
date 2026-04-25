const { logChannelUpdate } = require('../utils/logging');
module.exports = { name: 'channelUpdate', async execute(oldChannel, newChannel) { await logChannelUpdate(oldChannel, newChannel); } };