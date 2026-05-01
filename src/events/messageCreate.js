const { GuildConfig } = require('../database/models');
const { verifyCaptcha } = require('../utils/captcha');
const { checkAutoMod } = require('../utils/automod');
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
    await checkAutoMod(message);
  },
};