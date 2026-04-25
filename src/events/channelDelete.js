const { logChannelDelete } = require('../utils/logging');
module.exports = { name: 'channelDelete', async execute(channel) { await logChannelDelete(channel); } };