const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const { getUserLevel, getConfig, xpRequiredForLevel, totalXpForLevel, getLevelFromTotalXp, addXp } = require('../../utils/levels');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('xp')
    .setDescription('Gérer l\'XP des membres')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand(sub => sub
      .setName('add')
      .setDescription('Ajouter de l\'XP à un membre')
      .addUserOption(o => o.setName('membre').setDescription('Membre').setRequired(true))
      .addIntegerOption(o => o.setName('montant').setDescription('Montant d\'XP').setRequired(true).setMinValue(1))
    )
    .addSubcommand(sub => sub
      .setName('remove')
      .setDescription('Retirer de l\'XP à un membre')
      .addUserOption(o => o.setName('membre').setDescription('Membre').setRequired(true))
      .addIntegerOption(o => o.setName('montant').setDescription('Montant d\'XP').setRequired(true).setMinValue(1))
    ),

  async execute(interaction) {
    const sub     = interaction.options.getSubcommand();
    const user    = interaction.options.getUser('membre');
    const montant = interaction.options.getInteger('montant');
    const config  = await getConfig(interaction.guildId);

    await interaction.deferReply({ ephemeral: true });

    const member = await interaction.guild.members.fetch(user.id).catch(() => null);

    // ── ADD ──
    if (sub === 'add') {
      const result = await addXp(interaction.guild, member, montant, config);

      const embed = new EmbedBuilder()
        .setColor(0x57F287)
        .setTitle('✨ XP ajouté !')
        .addFields(
          { name: 'Membre',      value: `<@${user.id}>`, inline: true },
          { name: 'XP ajouté',  value: `**+${montant}** XP`, inline: true },
          { name: 'Niveau',     value: `**${result.user.level}**`, inline: true },
          { name: 'XP total',   value: `**${result.user.totalXp}** XP`, inline: true },
        )
        .setTimestamp();

      if (result.leveledUp) {
        embed.setDescription(`🎉 <@${user.id}> est passé au niveau **${result.newLevel}** !`);
      }

      return interaction.editReply({ embeds: [embed] });
    }

    // ── REMOVE ──
    if (sub === 'remove') {
      const userLevel = await getUserLevel(interaction.guildId, user.id);

      const newTotalXp  = Math.max(0, userLevel.totalXp - montant);
      const newLevel    = getLevelFromTotalXp(newTotalXp, config.curve);
      const xpForLevel  = totalXpForLevel(newLevel, config.curve);

      userLevel.totalXp = newTotalXp;
      userLevel.level   = newLevel;
      userLevel.xp      = newTotalXp - xpForLevel;
      await userLevel.save();

      const embed = new EmbedBuilder()
        .setColor(0xFF6B6B)
        .setTitle('✨ XP retiré !')
        .addFields(
          { name: 'Membre',      value: `<@${user.id}>`, inline: true },
          { name: 'XP retiré',  value: `**-${montant}** XP`, inline: true },
          { name: 'Niveau',     value: `**${newLevel}**`, inline: true },
          { name: 'XP total',   value: `**${newTotalXp}** XP`, inline: true },
        )
        .setTimestamp();

      return interaction.editReply({ embeds: [embed] });
    }
  },
};