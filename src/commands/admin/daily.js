const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getConfig, getWallet, formatMoney, formatCooldown, addMoney } = require('../../utils/economy');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('daily')
    .setDescription('Récupérer votre bonus quotidien'),

  async execute(interaction) {
    await interaction.deferReply();

    const config = await getConfig(interaction.guildId);
    const wallet = await getWallet(interaction.guildId, interaction.user.id);
    const now    = Date.now();

    // Vérifier cooldown daily
    if (wallet.lastDaily) {
      const remaining = wallet.lastDaily.getTime() + config.daily.cooldown - now;
      if (remaining > 0) {
        return interaction.editReply({ content: `⏳ Tu as déjà récupéré ton bonus aujourd'hui. Reviens dans **${formatCooldown(remaining)}**.` });
      }
    }

    wallet.lastDaily = new Date();
    await wallet.save();
    const updatedWallet = await addMoney(interaction.guildId, interaction.user.id, config.daily.amount);

    const embed = new EmbedBuilder()
      .setColor(0xFFD700)
      .setTitle('🎁 Bonus quotidien !')
      .setDescription(`Tu as récupéré ton bonus quotidien de ${formatMoney(config.daily.amount, config)} !`)
      .addFields(
        { name: '💰 Nouveau solde',   value: formatMoney(updatedWallet.balance, config), inline: true },
        { name: '⏱️ Prochain bonus',  value: `<t:${Math.floor((now + config.daily.cooldown) / 1000)}:R>`, inline: true },
      )
      .setThumbnail(interaction.user.displayAvatarURL())
      .setTimestamp();

    await interaction.editReply({ embeds: [embed] });
  },
};