const { logRoleDelete } = require('../utils/logging');
module.exports = { name: 'roleDelete', async execute(role) { await logRoleDelete(role); } };