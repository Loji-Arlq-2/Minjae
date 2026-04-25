const { logThreadDelete } = require('../utils/logging');
module.exports = { name: 'threadDelete', async execute(thread) { await logThreadDelete(thread); } };