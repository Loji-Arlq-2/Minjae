const { logMemberJoin } = require('../utils/logging');
const { sendCaptcha } = require('../utils/captcha');
const { GuildConfig } = require('../database/models');
module.exports = {
  name: 'guildMemberAdd',
  async execute(member) {
    await logMemberJoin(member);
    const config = await GuildConfig.findOne({ guildId: member.guild.id });
    if (config?.captcha?.enabled) {
      if (config.captcha.unverifiedRole) await member.roles.add(config.captcha.unverifiedRole).catch(() => {});
      await sendCaptcha(member, config);
    }
    if (config?.welcome?.enabled) {
      const ch = member.guild.channels.cache.get(config.welcome.channelId);
      if (ch) {
        let msg = (config.welcome.message || 'Bienvenue {user} sur {server} !').replace('{user}', '<@' + member.id + '>').replace('{server}', member.guild.name).replace('{count}', member.guild.memberCount);
        await ch.send(msg);
      }
      for (const roleId of (config.welcome.roles || [])) await member.roles.add(roleId).catch(() => {});
    }
  },
};