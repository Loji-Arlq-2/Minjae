const { GuildConfig } = require('../database/models');
const { verifyCaptcha } = require('../utils/captcha');
const spamMap = new Map();
module.exports = {
  name: 'messageCreate',
  async execute(message, client) {
    if (message.author.bot || !message.guild) return;
    const config = await GuildConfig.findOne({ guildId: message.guild.id });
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
    if (config?.moderation?.autoMod?.antiSpam) {
      const key = message.guild.id + ':' + message.author.id;
      const now = Date.now(), win = config.moderation.autoMod.timeWindow || 5000, max = config.moderation.autoMod.maxMessages || 5;
      const msgs = (spamMap.get(key) || []).filter(t => now - t < win);
      msgs.push(now); spamMap.set(key, msgs);
      if (msgs.length >= max) {
        await message.member.timeout(30000, 'Auto-mod: spam').catch(() => {});
        message.channel.send({ content: '🚫 <@' + message.author.id + '> Spam — timeout 30s.' }).then(m => setTimeout(() => m.delete().catch(() => {}), 5000));
        spamMap.delete(key); return;
      }
    }
    if (config?.moderation?.autoMod?.antiMassMention) {
      const max = config.moderation.autoMod.maxMentions || 5;
      if (message.mentions.users.size >= max || message.mentions.roles.size >= max) {
        await message.delete().catch(() => {});
        await message.member.timeout(60000, 'Auto-mod: mass-mention').catch(() => {});
        message.channel.send({ content: '🚫 <@' + message.author.id + '> Mass-mention interdit.' }).then(m => setTimeout(() => m.delete().catch(() => {}), 5000));
      }
    }
  },
};