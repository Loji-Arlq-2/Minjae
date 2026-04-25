const { logChannelCreate } = require('../utils/logging');
module.exports = { name: 'channelCreate', async execute(channel) { await logChannelCreate(channel); } };