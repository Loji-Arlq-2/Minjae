const { logMessageDelete } = require('../utils/logging');
module.exports = { name: 'messageDelete', async execute(message) { await logMessageDelete(message); } };