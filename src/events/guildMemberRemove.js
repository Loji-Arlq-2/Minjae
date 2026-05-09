const { logMemberLeave } = require('../utils/logging');
const { GuildConfig, CustomEmbed, Captcha } = require('../database/models');
const { buildEmbed } = require('../commands/admin/embed');
const { deleteCaptchaMessage } = require('../utils/captcha');
module.exports = {
  name: 'guildMemberRemove',
  async execute(member) {
    await logMemberLeave(member);

    // Supprimer le message captcha si la personne quitte
    const record = await Captcha.findOne({ guildId: member.guild.id, userId: member.id, verified: false });
    if (record) {
      await deleteCaptchaMessage(member.guild, record);
      await record.deleteOne();
    }

    const config = await GuildConfig.findOne({ guildId: member.guild.id });
    if (config?.goodbye?.enabled && config.goodbye.channelId) {
      const ch = member.guild.channels.cache.get(config.goodbye.channelId);
      if (ch && config.goodbye.embedName) {
        const embedData = await CustomEmbed.findOne({ guildId: member.guild.id, name: config.goodbye.embedName });
        if (embedData) {
          const embed = buildEmbed(embedData, member);
          await ch.send({ embeds: [embed] });
        }
      }
    }
  },
};