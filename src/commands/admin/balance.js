const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getConfig, getWallet, formatMoney } = require('../../utils/economy');
const { Wallet } = require('../../database/models');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('balance')
    .setDescription('Voir son solde ou celui d\'un membre')
    .addUserOption(o => o.setName('membre').setDescription('Membre')),

  async execute(interaction) {
    await interaction.deferReply();

    const user   = interaction.options.getUser('membre') || interaction.user;
    const config = await getConfig(interaction.guildId);
    const wallet = await getWallet(interaction.guildId, user.id);
    const member = await interaction.guild.members.fetch(user.id).catch(() => null);

    // Classement
    const allWallets = await Wallet.find({ guildId: interaction.guildId }).sort({ balance: -1 });
    const rank       = allWallets.findIndex(w => w.userId === user.id) + 1;

    const embed = new EmbedBuilder()
      .setColor(0xFFD700)
      .setTitle(`💰 Solde de ${user.username}`)
      .setThumbnail(user.displayAvatarURL())
      .addFields(
        { name: 'Solde',          value: formatMoney(wallet.balance, config), inline: true },
        { name: '📊 Classement',  value: `#${rank}`, inline: true },
        { name: '📈 Total gagné', value: formatMoney(wallet.totalEarned, config), inline: true },
        { name: '📉 Total dépensé',value: formatMoney(wallet.totalSpent, config), inline: true },
      )
      .setFooter({ text: `ID: ${user.id}` })
      .setTimestamp();

    await interaction.editReply({ embeds: [embed] });
  },
};