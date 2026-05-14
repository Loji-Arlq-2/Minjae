const { logMemberRolesUpdate } = require('../utils/logging');
const { GuildConfig, CustomEmbed } = require('../database/models');
const { buildEmbed } = require('../commands/admin/embed');
const { EmbedBuilder } = require('discord.js');
module.exports = {
  name: 'guildMemberUpdate',
  async execute(oldMember, newMember) {
    await logMemberRolesUpdate(oldMember, newMember);

    // Détecter un nouveau boost
    const wasBosting = oldMember.premiumSince;
    const isBosting  = newMember.premiumSince;

    if (!wasBosting && isBosting) {
      const config = await GuildConfig.findOne({ guildId: newMember.guild.id });

      // Message de boost
      if (config?.boost?.enabled && config.boost.channelId) {
        const ch = newMember.guild.channels.cache.get(config.boost.channelId);
        if (ch && config.boost.embedName) {
          const embedData = await CustomEmbed.findOne({ guildId: newMember.guild.id, name: config.boost.embedName });
          if (embedData) {
            const embed = buildEmbed(embedData, newMember);
            await ch.send({ content: `<@${newMember.id}>`, embeds: [embed] });
          }
        }
      }

      // Log boost
      const logChannelId = config?.logs?.boost || config?.logs?.global;
      if (logChannelId) {
        const logChannel = newMember.guild.channels.cache.get(logChannelId);
        if (logChannel) {
          const logEmbed = new EmbedBuilder()
            .setColor(0xFF73FA)
            .setTitle('🚀 Nouveau boost !')
            .setDescription(`<@${newMember.id}> vient de booster le serveur !`)
            .setThumbnail(newMember.user.displayAvatarURL())
            .addFields(
              { name: '👤 Membre',    value: `<@${newMember.id}> (\`${newMember.user.tag}\`)`, inline: true },
              { name: '🚀 Boosts',    value: `${newMember.guild.premiumSubscriptionCount}`, inline: true },
              { name: '⭐ Niveau',    value: `Niveau ${newMember.guild.premiumTier}`, inline: true },
            )
            .setFooter({ text: `ID: ${newMember.id}` })
            .setTimestamp();
          await logChannel.send({ embeds: [logEmbed] }).catch(() => {});
        }
      }
    }
  },
};