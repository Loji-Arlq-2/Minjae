const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getConfig, getWallet, formatMoney, formatCooldown, addMoney } = require('../../utils/economy');

const workMessages = [
  'Tu as travaillé comme développeur et gagné',
  'Tu as livré des pizzas et gagné',
  'Tu as réparé des ordinateurs et gagné',
  'Tu as donné des cours particuliers et gagné',
  'Tu as fait du jardinage et gagné',
  'Tu as travaillé dans un café et gagné',
  'Tu as vendu des articles en ligne et gagné',
  'Tu as fait du babysitting et gagné',
  'Tu as travaillé comme graphiste et gagné',
  'Tu as effectué des livraisons et gagné',
  'Tu as fait du nettoyage et gagné',
  'Tu as travaillé comme chauffeur et gagné',
];

module.exports = {
  data: new SlashCommandBuilder()
    .setName('work')
    .setDescription('Travailler pour gagner de l\'argent'),

  async execute(interaction) {
    await interaction.deferReply();

    const config = await getConfig(interaction.guildId);
    const wallet = await getWallet(interaction.guildId, interaction.user.id);
    const now    = Date.now();

    // Vérifier cooldown rob (si pris en flag)
    if (wallet.robCooldown && wallet.robCooldown > new Date()) {
      const remaining = wallet.robCooldown.getTime() - now;
      return interaction.editReply({ content: `⛔ Tu as été pris en flagrant délit de vol ! Tu ne peux pas travailler pendant encore **${formatCooldown(remaining)}**.` });
    }

    // Vérifier cooldown work
    if (wallet.lastWork) {
      const remaining = wallet.lastWork.getTime() + config.work.cooldown - now;
      if (remaining > 0) {
        return interaction.editReply({ content: `⏳ Tu as déjà travaillé récemment. Reviens dans **${formatCooldown(remaining)}**.` });
      }
    }

    // Calculer le gain
    const gain    = Math.floor(Math.random() * (config.work.maxAmount - config.work.minAmount + 1)) + config.work.minAmount;
    const message = workMessages[Math.floor(Math.random() * workMessages.length)];

    wallet.lastWork = new Date();
    await wallet.save();
    const updatedWallet = await addMoney(interaction.guildId, interaction.user.id, gain);

    const embed = new EmbedBuilder()
      .setColor(0x57F287)
      .setTitle('💼 Travail effectué !')
      .setDescription(`${message} ${formatMoney(gain, config)} !`)
      .addFields(
        { name: '💰 Nouveau solde', value: formatMoney(updatedWallet.balance, config), inline: true },
        { name: '⏱️ Prochain work', value: `<t:${Math.floor((now + config.work.cooldown) / 1000)}:R>`, inline: true },
      )
      .setThumbnail(interaction.user.displayAvatarURL())
      .setTimestamp();

    await interaction.editReply({ embeds: [embed] });
  },
};