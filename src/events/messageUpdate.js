const { logMessageUpdate } = require('../utils/logging');
module.exports = { name: 'messageUpdate', async execute(oldMsg, newMsg) { await logMessageUpdate(oldMsg, newMsg); } };