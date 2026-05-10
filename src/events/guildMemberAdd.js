const { logMemberJoin } = require('../utils/logging');
const { sendCaptcha } = require('../utils/captcha');
const { GuildConfig, CustomEmbed } = require('../database/models');
const { buildEmbed } = require('../commands/admin/embed');

module.exports = {
  name: 'guildMemberAdd',
  async execute(member) {
    console.log(`👤 Nouveau membre : ${member.user.tag}`);
    await logMemberJoin(member);

    const config = await GuildConfig.findOne({ guildId: member.guild.id });
    console.log(`⚙️ Config captcha :`, config?.captcha);

    if (config?.captcha?.enabled) {
      console.log(`🔐 Captcha activé, envoi en cours...`);
      if (config.captcha.unverifiedRole) {
        await member.roles.add(config.captcha.unverifiedRole).catch(e => console.log('Erreur rôle:', e.message));
      }
      await sendCaptcha(member, config).catch(e => console.log('Erreur sendCaptcha:', e.message));
      console.log(`✅ sendCaptcha terminé`);
    }

    console.log(`⚙️ Config welcome :`, config?.welcome);
    if (config?.welcome?.enabled && config.welcome.channelId) {
      const ch = member.guild.channels.cache.get(config.welcome.channelId);
      if (ch) {
        if (config.welcome.embedName) {
          const embedData = await CustomEmbed.findOne({ guildId: member.guild.id, name: config.welcome.embedName });
          if (embedData) {
            const embed = buildEmbed(embedData, member);
            await ch.send({ embeds: [embed] });
          }
        } else if (config.welcome.message) {
          let msg = config.welcome.message.replace('{user}', '<@' + member.id + '>').replace('{server}', member.guild.name).replace('{count}', member.guild.memberCount);
          await ch.send(msg);
        }
      }
      for (const roleId of (config.welcome.roles || [])) await member.roles.add(roleId).catch(() => {});
    }
  },
};