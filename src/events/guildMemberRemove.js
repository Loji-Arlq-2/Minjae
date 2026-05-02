const { logMemberLeave } = require('../utils/logging');
const { GuildConfig, CustomEmbed } = require('../database/models');
const { buildEmbed } = require('../commands/admin/embed');
module.exports = {
  name: 'guildMemberRemove',
  async execute(member) {
    await logMemberLeave(member);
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