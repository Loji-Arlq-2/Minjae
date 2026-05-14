const { GuildConfig, LevelConfig } = require('../database/models');
const { verifyCaptcha } = require('../utils/captcha');
const { checkAutoMod } = require('../utils/automod');
const { getConfig, addXp } = require('../utils/levels');

module.exports = {
  name: 'messageCreate',
  async execute(message, client) {
    if (message.author.bot || !message.guild) return;

    const config = await GuildConfig.findOne({ guildId: message.guild.id });

    // ── Captcha vérification ──
    if (config?.captcha?.enabled && config.captcha.channelId === message.channel.id) {
      const result = await verifyCaptcha(message.member, message.content, config);
      await message.delete().catch(() => {});
      let reply;
      if (result.success) reply = '✅ <@' + message.author.id + '> Vérifié ! Accès accordé.';
      else if (result.reason === 'wrong_code') reply = '❌ <@' + message.author.id + '> Code incorrect. Encore **' + result.remaining + '** tentative(s).';
      else reply = '🚫 <@' + message.author.id + '> Trop de tentatives / captcha expiré.';
      if (reply) message.channel.send({ content: reply }).then(m => setTimeout(() => m.delete().catch(() => {}), 6000));
      return;
    }

    // ── Anti-spam ──
    await checkAutoMod(message);

    // ── Système de niveaux ──
    const levelConfig = await getConfig(message.guild.id);
    if (levelConfig?.enabled) {
      if (levelConfig.ignoredChannels?.includes(message.channel.id)) return;

      const now      = Date.now();
      const { UserLevel } = require('../database/models');
      const userLevel = await UserLevel.findOne({ guildId: message.guild.id, userId: message.author.id });

      // Vérifier le cooldown
      if (userLevel?.lastXpAt && (now - userLevel.lastXpAt.getTime()) < levelConfig.cooldown) return;

      // Calculer l'XP gagné
      const xpGain = message.content.length > 200 ? levelConfig.xpPerLongMsg : levelConfig.xpPerShortMsg;

      // Mettre à jour lastXpAt
      if (userLevel) {
        userLevel.lastXpAt = new Date();
        await userLevel.save();
      }

      await addXp(message.guild, message.member, xpGain, levelConfig);
    }
  },
};