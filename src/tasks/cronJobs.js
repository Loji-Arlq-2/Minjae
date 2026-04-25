const cron = require('node-cron');
const { Infraction } = require('../database/models');

module.exports = (client) => {
  cron.schedule('* * * * *', async () => {
    const now = new Date();

    const expiredMutes = await Infraction.find({
      type:      'mute',
      active:    true,
      expiresAt: { $lte: now },
    });

    for (const inf of expiredMutes) {
      try {
        const guild  = client.guilds.cache.get(inf.guildId);
        if (!guild) continue;
        const member = await guild.members.fetch(inf.userId).catch(() => null);
        if (member?.communicationDisabledUntil) {
          await member.timeout(null, 'Mute expiré automatiquement');
        }
        inf.active = false;
        await inf.save();
      } catch (e) { console.error('CronJob unmute error:', e); }
    }

    const expiredBans = await Infraction.find({
      type:      'ban',
      active:    true,
      expiresAt: { $lte: now },
    });

    for (const inf of expiredBans) {
      try {
        const guild = client.guilds.cache.get(inf.guildId);
        if (!guild) continue;
        await guild.members.unban(inf.userId, 'Ban temporaire expiré').catch(() => {});
        inf.active = false;
        await inf.save();
      } catch (e) { console.error('CronJob unban error:', e); }
    }
  });

  console.log('✅ Tâches cron démarrées (sanctions automatiques)');
};