const { logRoleCreate } = require('../utils/logging');
module.exports = { name: 'roleCreate', async execute(role) { await logRoleCreate(role); } };