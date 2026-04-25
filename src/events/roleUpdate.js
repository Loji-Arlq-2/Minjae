const { logRoleUpdate } = require('../utils/logging');
module.exports = { name: 'roleUpdate', async execute(oldRole, newRole) { await logRoleUpdate(oldRole, newRole); } };