const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getConfig, formatMoney } = require('../../utils/economy');
const { Wallet } = require('../../database/models');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('leaderboard')
    .setDescription('Voir le classement des membres les plus riches'),

  async execute(interaction) {
    await interaction.deferReply();

    const config  = await getConfig(interaction.guildId);
    const wallets = await Wallet.find({ guildId: interaction.guildId, balance: { $gt: 0 } })
      .sort({ balance: -1 })
      .limit(10);

    if (!wallets.length) {
      return interaction.editReply({ content: 'ℹ️ Aucun membre n\'a encore d\'argent sur ce serveur.' });
    }

    const medals = ['🥇', '🥈', '🥉'];
    const rows   = [];

    for (let i = 0; i < wallets.length; i++) {
      const w      = wallets[i];
      const member = await interaction.guild.members.fetch(w.userId).catch(() => null);
      const name   = member?.user?.username || `Utilisateur inconnu`;
      const medal  = medals[i] || `**${i + 1}.**`;
      rows.push(`${medal} **${name}** — ${formatMoney(w.balance, config)}`);
    }

    // Position du membre actuel
    const allWallets  = await Wallet.find({ guildId: interaction.guildId }).sort({ balance: -1 });
    const myRank      = allWallets.findIndex(w => w.userId === interaction.user.id) + 1;
    const myWallet    = allWallets.find(w => w.userId === interaction.user.id);

    const embed = new EmbedBuilder()
      .setColor(0xFFD700)
      .setTitle(`🏆 Classement — ${interaction.guild.name}`)
      .setDescription(rows.join('\n'))
      .setFooter({ text: `Ta position : #${myRank} — ${myWallet ? formatMoney(myWallet.balance, config) : formatMoney(0, config)}` })
      .setTimestamp();

    await interaction.editReply({ embeds: [embed] });
  },
};