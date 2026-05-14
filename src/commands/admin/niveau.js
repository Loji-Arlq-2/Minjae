const {
  SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder,
} = require('discord.js');
const { LevelConfig, UserLevel } = require('../../database/models');
const { getConfig, getUserLevel, xpRequiredForLevel, totalXpForLevel, getLevelFromTotalXp, progressBar, addXp } = require('../../utils/levels');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('niveau')
    .setDescription('Voir son niveau ou gérer le système de niveaux')
    .addSubcommand(sub => sub
      .setName('voir')
      .setDescription('Voir son niveau ou celui d\'un membre')
      .addUserOption(o => o.setName('membre').setDescription('Membre'))
    )
    .addSubcommand(sub => sub
      .setName('setup')
      .setDescription('Configurer le système de niveaux')
      .addBooleanOption(o => o.setName('activer').setDescription('Activer/désactiver').setRequired(true))
      .addChannelOption(o => o.setName('salon').setDescription('Salon d\'annonce des level up'))
      .addIntegerOption(o => o.setName('xp_court').setDescription('XP par message court (<200 caractères)').setMinValue(1))
      .addIntegerOption(o => o.setName('xp_long').setDescription('XP par message long (>200 caractères)').setMinValue(1))
      .addIntegerOption(o => o.setName('cooldown').setDescription('Cooldown en secondes entre deux gains d\'XP').setMinValue(1))
      .addStringOption(o => o.setName('courbe').setDescription('Type de progression')
        .addChoices(
          { name: '📈 Exponentielle (de plus en plus difficile)', value: 'exponential' },
          { name: '📊 Linéaire (progression constante)',          value: 'linear' },
          { name: '📉 Stable (paliers fixes)',                    value: 'stable' },
        ))
    )
    .addSubcommand(sub => sub
      .setName('role')
      .setDescription('Attribuer un rôle à un niveau')
      .addIntegerOption(o => o.setName('niveau').setDescription('Niveau requis').setRequired(true).setMinValue(1))
      .addRoleOption(o => o.setName('role').setDescription('Rôle à attribuer').setRequired(true))
    )
    .addSubcommand(sub => sub
      .setName('role-remove')
      .setDescription('Supprimer un rôle d\'un niveau')
      .addIntegerOption(o => o.setName('niveau').setDescription('Niveau').setRequired(true).setMinValue(1))
    )
    .addSubcommand(sub => sub
      .setName('roles-list')
      .setDescription('Voir tous les rôles configurés par niveau')
    )
    .addSubcommand(sub => sub
      .setName('add')
      .setDescription('Ajouter des niveaux à un membre')
      .addUserOption(o => o.setName('membre').setDescription('Membre').setRequired(true))
      .addIntegerOption(o => o.setName('niveaux').setDescription('Nombre de niveaux à ajouter').setRequired(true).setMinValue(1))
    )
    .addSubcommand(sub => sub
      .setName('remove')
      .setDescription('Retirer des niveaux à un membre')
      .addUserOption(o => o.setName('membre').setDescription('Membre').setRequired(true))
      .addIntegerOption(o => o.setName('niveaux').setDescription('Nombre de niveaux à retirer').setRequired(true).setMinValue(1))
    )
    .addSubcommand(sub => sub
      .setName('reset')
      .setDescription('Réinitialiser le niveau d\'un membre')
      .addUserOption(o => o.setName('membre').setDescription('Membre').setRequired(true))
    ),

  async execute(interaction) {
    const sub    = interaction.options.getSubcommand();
    const config = await getConfig(interaction.guildId);

    // ── VOIR ──
    if (sub === 'voir') {
      await interaction.deferReply();
      const user      = interaction.options.getUser('membre') || interaction.user;
      const userLevel = await getUserLevel(interaction.guildId, user.id);
      const xpNeeded  = xpRequiredForLevel(userLevel.level + 1, config.curve);
      const bar       = progressBar(userLevel.xp, xpNeeded);

      // Classement
      const allUsers = await UserLevel.find({ guildId: interaction.guildId }).sort({ totalXp: -1 });
      const rank     = allUsers.findIndex(u => u.userId === user.id) + 1;

      const embed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle(`⭐ Niveau de ${user.username}`)
        .setThumbnail(user.displayAvatarURL())
        .addFields(
          { name: '⭐ Niveau',       value: `**${userLevel.level}**`, inline: true },
          { name: '📊 Classement',   value: `**#${rank}**`, inline: true },
          { name: '✨ XP Total',     value: `**${userLevel.totalXp}**`, inline: true },
          { name: `📈 Progression vers niveau ${userLevel.level + 1}`,
            value: `\`${bar}\` **${userLevel.xp}** / **${xpNeeded}** XP` },
        )
        .setFooter({ text: `Courbe : ${config.curve}` })
        .setTimestamp();

      return interaction.editReply({ embeds: [embed] });
    }

    // ── SETUP ──
    if (sub === 'setup') {
      if (!interaction.member.permissions.has('Administrator')) {
        return interaction.reply({ content: '❌ Tu n\'as pas la permission d\'utiliser cette commande.', ephemeral: true });
      }
      await interaction.deferReply({ ephemeral: true });

      const activer  = interaction.options.getBoolean('activer');
      const salon    = interaction.options.getChannel('salon');
      const xpCourt  = interaction.options.getInteger('xp_court');
      const xpLong   = interaction.options.getInteger('xp_long');
      const cooldown = interaction.options.getInteger('cooldown');
      const courbe   = interaction.options.getString('courbe');

      config.enabled = activer;
      if (salon)    config.channelId     = salon.id;
      if (xpCourt)  config.xpPerShortMsg = xpCourt;
      if (xpLong)   config.xpPerLongMsg  = xpLong;
      if (cooldown) config.cooldown      = cooldown * 1000;
      if (courbe)   config.curve         = courbe;

      await config.save();

      const embed = new EmbedBuilder()
        .setColor(0x57F287)
        .setTitle('⭐ Système de niveaux configuré !')
        .addFields(
          { name: 'Statut',          value: activer ? '✅ Activé' : '❌ Désactivé', inline: true },
          { name: 'Salon',           value: salon ? `<#${salon.id}>` : config.channelId ? `<#${config.channelId}>` : 'Non défini', inline: true },
          { name: 'XP msg court',    value: `${config.xpPerShortMsg} XP`, inline: true },
          { name: 'XP msg long',     value: `${config.xpPerLongMsg} XP`, inline: true },
          { name: 'Cooldown',        value: `${config.cooldown / 1000}s`, inline: true },
          { name: 'Courbe',          value: config.curve, inline: true },
        )
        .setTimestamp();

      return interaction.editReply({ embeds: [embed] });
    }

    // ── ROLE ──
    if (sub === 'role') {
      if (!interaction.member.permissions.has('Administrator')) {
        return interaction.reply({ content: '❌ Tu n\'as pas la permission d\'utiliser cette commande.', ephemeral: true });
      }
      await interaction.deferReply({ ephemeral: true });

      const level  = interaction.options.getInteger('niveau');
      const role   = interaction.options.getRole('role');

      const existing = config.roles.findIndex(r => r.level === level);
      if (existing !== -1) {
        config.roles[existing].roleId = role.id;
      } else {
        config.roles.push({ level, roleId: role.id });
        config.roles.sort((a, b) => a.level - b.level);
      }

      config.markModified('roles');
      await config.save();

      return interaction.editReply({ content: `✅ Rôle <@&${role.id}> attribué au niveau **${level}** !` });
    }

    // ── ROLE REMOVE ──
    if (sub === 'role-remove') {
      if (!interaction.member.permissions.has('Administrator')) {
        return interaction.reply({ content: '❌ Tu n\'as pas la permission d\'utiliser cette commande.', ephemeral: true });
      }
      await interaction.deferReply({ ephemeral: true });

      const level = interaction.options.getInteger('niveau');
      config.roles = config.roles.filter(r => r.level !== level);
      config.markModified('roles');
      await config.save();

      return interaction.editReply({ content: `✅ Rôle retiré du niveau **${level}**.` });
    }

    // ── ROLES LIST ──
    if (sub === 'roles-list') {
      if (!interaction.member.permissions.has('Administrator')) {
        return interaction.reply({ content: '❌ Tu n\'as pas la permission d\'utiliser cette commande.', ephemeral: true });
      }
      await interaction.deferReply({ ephemeral: true });

      if (!config.roles.length) return interaction.editReply({ content: 'ℹ️ Aucun rôle configuré.' });

      const embed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle('🎭 Rôles par niveau')
        .setDescription(config.roles.sort((a, b) => a.level - b.level).map(r =>
          `**Niveau ${r.level}** → <@&${r.roleId}>`
        ).join('\n'))
        .setTimestamp();

      return interaction.editReply({ embeds: [embed] });
    }

    // ── ADD ──
    if (sub === 'add') {
      if (!interaction.member.permissions.has('Administrator')) {
        return interaction.reply({ content: '❌ Tu n\'as pas la permission d\'utiliser cette commande.', ephemeral: true });
      }
      await interaction.deferReply({ ephemeral: true });

      const user    = interaction.options.getUser('membre');
      const niveaux = interaction.options.getInteger('niveaux');
      const member  = await interaction.guild.members.fetch(user.id).catch(() => null);

      const userLevel  = await getUserLevel(interaction.guildId, user.id);
      const targetLevel= userLevel.level + niveaux;
      const xpNeeded   = totalXpForLevel(targetLevel, config.curve);
      const xpToAdd    = xpNeeded - userLevel.totalXp;

      if (xpToAdd > 0 && member) await addXp(interaction.guild, member, xpToAdd, config);

      return interaction.editReply({ content: `✅ **${niveaux}** niveau(x) ajouté(s) à <@${user.id}>. Nouveau niveau : **${targetLevel}**` });
    }

    // ── REMOVE ──
    if (sub === 'remove') {
      if (!interaction.member.permissions.has('Administrator')) {
        return interaction.reply({ content: '❌ Tu n\'as pas la permission d\'utiliser cette commande.', ephemeral: true });
      }
      await interaction.deferReply({ ephemeral: true });

      const user    = interaction.options.getUser('membre');
      const niveaux = interaction.options.getInteger('niveaux');

      const userLevel   = await getUserLevel(interaction.guildId, user.id);
      const targetLevel = Math.max(0, userLevel.level - niveaux);
      const xpNeeded    = totalXpForLevel(targetLevel, config.curve);

      userLevel.level   = targetLevel;
      userLevel.totalXp = xpNeeded;
      userLevel.xp      = 0;
      await userLevel.save();

      return interaction.editReply({ content: `✅ **${niveaux}** niveau(x) retiré(s) à <@${user.id}>. Nouveau niveau : **${targetLevel}**` });
    }

    // ── RESET ──
    if (sub === 'reset') {
      if (!interaction.member.permissions.has('Administrator')) {
        return interaction.reply({ content: '❌ Tu n\'as pas la permission d\'utiliser cette commande.', ephemeral: true });
      }
      await interaction.deferReply({ ephemeral: true });

      const user = interaction.options.getUser('membre');
      await UserLevel.findOneAndUpdate(
        { guildId: interaction.guildId, userId: user.id },
        { xp: 0, level: 0, totalXp: 0 },
        { upsert: true }
      );

      return interaction.editReply({ content: `✅ Niveau de <@${user.id}> réinitialisé.` });
    }
  },
};