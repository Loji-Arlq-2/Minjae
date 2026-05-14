const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getConfig, xpRequiredForLevel } = require('../../utils/levels');
const { UserLevel } = require('../../database/models');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('classement')
    .setDescription('Voir le classement des membres par niveau'),

  async execute(interaction) {
    await interaction.deferReply();

    const config  = await getConfig(interaction.guildId);
    const users   = await UserLevel.find({ guildId: interaction.guildId, totalXp: { $gt: 0 } })
      .sort({ totalXp: -1 })
      .limit(10);

    if (!users.length) {
      return interaction.editReply({ content: 'ℹ️ Aucun membre n\'a encore gagné d\'XP sur ce serveur.' });
    }

    const medals = ['🥇', '🥈', '🥉'];
    const rows   = [];

    for (let i = 0; i < users.length; i++) {
      const u      = users[i];
      const member = await interaction.guild.members.fetch(u.userId).catch(() => null);
      const name   = member?.user?.username || 'Utilisateur inconnu';
      const medal  = medals[i] || `**${i + 1}.**`;
      const xpNeeded = xpRequiredForLevel(u.level + 1, config.curve);
      rows.push(`${medal} **${name}** — Niveau **${u.level}** (${u.xp}/${xpNeeded} XP)`);
    }

    // Position du membre actuel
    const allUsers = await UserLevel.find({ guildId: interaction.guildId }).sort({ totalXp: -1 });
    const myRank   = allUsers.findIndex(u => u.userId === interaction.user.id) + 1;
    const myData   = allUsers.find(u => u.userId === interaction.user.id);

    const embed = new EmbedBuilder()
      .setColor(0xFFD700)
      .setTitle(`🏆 Classement niveaux — ${interaction.guild.name}`)
      .setDescription(rows.join('\n'))
      .setFooter({ text: `Ta position : #${myRank} — Niveau ${myData?.level || 0}` })
      .setTimestamp();

    await interaction.editReply({ embeds: [embed] });
  },
};