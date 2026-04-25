const { logThreadCreate } = require('../utils/logging');
module.exports = { name: 'threadCreate', async execute(thread) { await logThreadCreate(thread); } };