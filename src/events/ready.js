const { ActivityType } = require('discord.js');
module.exports = {
  name: 'ready', once: true,
  async execute(client) {
    console.log('✅ Connecté en tant que ' + client.user.tag);
    client.user.setPresence({ activities: [{ name: client.guilds.cache.size + ' serveurs', type: ActivityType.Watching }], status: 'online' });
    require('../tasks/cronJobs')(client);
  },
};