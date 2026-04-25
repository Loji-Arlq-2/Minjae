const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const { warnUser, muteUser, kickUser, banUser, parseDuration, formatDuration } = require('../../utils/moderation');
const { Infraction } = require('../../database/models');

const warn = {
  data: new SlashCommandBuilder()
    .setName('warn')
    .setDescription('Avertir un membre')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption(o => o.setName('membre').setDescription('Membre à avertir').setRequired(true))
    .addStringOption(o => o.setName('raison').setDescription('Raison').setRequired(true)),

  async execute(interaction) {
    const target = interaction.options.getMember('membre');
    const reason = interaction.options.getString('raison');

    if (!target) return interaction.reply({ content: '❌ Membre introuvable.', ephemeral: true });
    if (target.id === interaction.user.id) return interaction.reply({ content: '❌ Tu ne peux pas t\'avertir toi-même.', ephemeral: true });

    await interaction.deferReply();
    const infraction = await warnUser({ guild: interaction.guild, target: target.user, moderator: interaction.user, reason });

    const embed = new EmbedBuilder()
      .setColor(0xFFA500)
      .setTitle('⚠️ Avertissement émis')
      .addFields(
        { name: 'Membre', value: `${target}`, inline: true },
        { name: 'Cas',    value: `#${infraction.caseId}`, inline: true },
        { name: 'Raison', value: reason },
      )
      .setTimestamp();
    await interaction.editReply({ embeds: [embed] });
  },
};

const mute = {
  data: new SlashCommandBuilder()
    .setName('mute')
    .setDescription('Rendre muet un membre temporairement')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption(o => o.setName('membre').setDescription('Membre à muter').setRequired(true))
    .addStringOption(o => o.setName('durée').setDescription('Durée ex: 10m, 2h, 1d').setRequired(true))
    .addStringOption(o => o.setName('raison').setDescription('Raison')),

  async execute(interaction) {
    const target   = interaction.options.getMember('membre');
    const dureStr  = interaction.options.getString('durée');
    const reason   = interaction.options.getString('raison') || 'Aucune raison';
    const duration = parseDuration(dureStr);

    if (!target)   return interaction.reply({ content: '❌ Membre introuvable.', ephemeral: true });
    if (!duration) return interaction.reply({ content: '❌ Format invalide. Exemples : `10m`, `2h`, `7d`', ephemeral: true });

    await interaction.deferReply();
    await muteUser({ guild: interaction.guild, target, moderator: interaction.user, reason, duration });

    await interaction.editReply({ embeds: [
      new EmbedBuilder().setColor(0xFF6B00)
        .setTitle('🔇 Membre rendu muet')
        .addFields(
          { name: 'Membre', value: `${target}`, inline: true },
          { name: 'Durée',  value: formatDuration(duration), inline: true },
          { name: 'Raison', value: reason },
        ).setTimestamp()
    ]});
  },
};

const unmute = {
  data: new SlashCommandBuilder()
    .setName('unmute')
    .setDescription('Retirer le mute d\'un membre')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption(o => o.setName('membre').setDescription('Membre').setRequired(true))
    .addStringOption(o => o.setName('raison').setDescription('Raison')),

  async execute(interaction) {
    const target = interaction.options.getMember('membre');
    const reason = interaction.options.getString('raison') || 'Aucune raison';

    if (!target) return interaction.reply({ content: '❌ Membre introuvable.', ephemeral: true });

    await interaction.deferReply();
    await target.timeout(null, reason);

    await interaction.editReply({ embeds: [
      new EmbedBuilder().setColor(0x57F287)
        .setTitle('🔊 Mute retiré')
        .addFields(
          { name: 'Membre', value: `${target}`, inline: true },
          { name: 'Raison', value: reason },
        ).setTimestamp()
    ]});
  },
};

const kick = {
  data: new SlashCommandBuilder()
    .setName('kick')
    .setDescription('Expulser un membre du serveur')
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
    .addUserOption(o => o.setName('membre').setDescription('Membre').setRequired(true))
    .addStringOption(o => o.setName('raison').setDescription('Raison')),

  async execute(interaction) {
    const target = interaction.options.getMember('membre');
    const reason = interaction.options.getString('raison') || 'Aucune raison';

    if (!target)          return interaction.reply({ content: '❌ Membre introuvable.', ephemeral: true });
    if (!target.kickable) return interaction.reply({ content: '❌ Je ne peux pas expulser ce membre.', ephemeral: true });

    await interaction.deferReply();
    await kickUser({ guild: interaction.guild, target, moderator: interaction.user, reason });

    await interaction.editReply({ embeds: [
      new EmbedBuilder().setColor(0xFF3B3B)
        .setTitle('👢 Membre expulsé')
        .addFields(
          { name: 'Membre', value: target.user.tag, inline: true },
          { name: 'Raison', value: reason },
        ).setTimestamp()
    ]});
  },
};

const ban = {
  data: new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Bannir un membre')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addUserOption(o => o.setName('membre').setDescription('Membre').setRequired(true))
    .addStringOption(o => o.setName('raison').setDescription('Raison'))
    .addStringOption(o => o.setName('durée').setDescription('Durée ex: 7d (vide = permanent)'))
    .addIntegerOption(o => o.setName('suppr_messages').setDescription('Supprimer messages des X derniers jours (0-7)').setMinValue(0).setMaxValue(7)),

  async execute(interaction) {
    const target   = interaction.options.getMember('membre') || interaction.options.getUser('membre');
    const reason   = interaction.options.getString('raison') || 'Aucune raison';
    const dureStr  = interaction.options.getString('durée');
    const delDays  = interaction.options.getInteger('suppr_messages') || 0;
    const duration = dureStr ? parseDuration(dureStr) : null;

    if (!target) return interaction.reply({ content: '❌ Membre introuvable.', ephemeral: true });

    await interaction.deferReply();
    await banUser({ guild: interaction.guild, target, moderator: interaction.user, reason, duration, deleteMessages: delDays });

    await interaction.editReply({ embeds: [
      new EmbedBuilder().setColor(0xFF0000)
        .setTitle('🔨 Membre banni')
        .addFields(
          { name: 'Membre', value: target.user?.tag || target.tag, inline: true },
          { name: 'Durée',  value: formatDuration(duration), inline: true },
          { name: 'Raison', value: reason },
        ).setTimestamp()
    ]});
  },
};

const unban = {
  data: new SlashCommandBuilder()
    .setName('unban')
    .setDescription('Débannir un utilisateur')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addStringOption(o => o.setName('userid').setDescription('ID de l\'utilisateur').setRequired(true))
    .addStringOption(o => o.setName('raison').setDescription('Raison')),

  async execute(interaction) {
    const userId = interaction.options.getString('userid');
    const reason = interaction.options.getString('raison') || 'Aucune raison';

    await interaction.deferReply();
    try {
      await interaction.guild.members.unban(userId, reason);
      await interaction.editReply({ embeds: [
        new EmbedBuilder().setColor(0x00BFFF)
          .setTitle('✅ Utilisateur débanni')
          .addFields(
            { name: 'ID',     value: userId },
            { name: 'Raison', value: reason },
          ).setTimestamp()
      ]});
    } catch {
      await interaction.editReply({ content: '❌ Utilisateur non trouvé dans les bans.' });
    }
  },
};

const infractions = {
  data: new SlashCommandBuilder()
    .setName('infractions')
    .setDescription('Voir les infractions d\'un membre')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption(o => o.setName('membre').setDescription('Membre').setRequired(true))
    .addIntegerOption(o => o.setName('page').setDescription('Page').setMinValue(1)),

  async execute(interaction) {
    const user  = interaction.options.getUser('membre');
    const page  = (interaction.options.getInteger('page') || 1) - 1;
    const limit = 5;

    await interaction.deferReply();

    const total = await Infraction.countDocuments({ guildId: interaction.guildId, userId: user.id });
    const items = await Infraction.find({ guildId: interaction.guildId, userId: user.id })
      .sort({ createdAt: -1 }).skip(page * limit).limit(limit);

    if (!total) return interaction.editReply({ content: `ℹ️ Aucune infraction pour ${user.tag}.` });

    const typeEmoji = { warn: '⚠️', mute: '🔇', kick: '👢', ban: '🔨', unmute: '🔊', unban: '✅' };

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setTitle(`📋 Infractions — ${user.tag}`)
      .setThumbnail(user.displayAvatarURL())
      .setDescription(items.map(i =>
        `**Cas #${i.caseId}** ${typeEmoji[i.type] || ''} \`${i.type.toUpperCase()}\`\n` +
        `📝 ${i.reason} • 🛡️ <@${i.modId}>\n` +
        `📅 <t:${Math.floor(i.createdAt.getTime() / 1000)}:R>`
      ).join('\n\n'))
      .setFooter({ text: `Page ${page + 1}/${Math.ceil(total / limit)} • ${total} infraction(s) au total` });

    await interaction.editReply({ embeds: [embed] });
  },
};

const purge = {
  data: new SlashCommandBuilder()
    .setName('purge')
    .setDescription('Supprimer des messages en masse')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addIntegerOption(o => o.setName('nombre').setDescription('Nombre de messages (1-100)').setRequired(true).setMinValue(1).setMaxValue(100))
    .addUserOption(o => o.setName('membre').setDescription('Filtrer par membre')),

  async execute(interaction) {
    const count  = interaction.options.getInteger('nombre');
    const member = interaction.options.getUser('membre');

    await interaction.deferReply({ ephemeral: true });

    let messages = await interaction.channel.messages.fetch({ limit: count + 1 });
    if (member) messages = messages.filter(m => m.author.id === member.id);

    const recent  = messages.filter(m => Date.now() - m.createdTimestamp < 14 * 24 * 60 * 60 * 1000);
    const deleted = await interaction.channel.bulkDelete(recent, true);

    await interaction.editReply({ content: `✅ **${deleted.size}** message(s) supprimé(s).` });
  },
};

const unwarn = {
  data: new SlashCommandBuilder()
    .setName('unwarn')
    .setDescription('Supprimer un avertissement d\'un membre')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption(o => o.setName('membre').setDescription('Membre').setRequired(true))
    .addIntegerOption(o => o.setName('cas').setDescription('Numéro du cas à supprimer').setRequired(true)),

  async execute(interaction) {
    const user   = interaction.options.getUser('membre');
    const caseId = interaction.options.getInteger('cas');

    await interaction.deferReply();

    const infraction = await Infraction.findOneAndUpdate(
      { guildId: interaction.guildId, userId: user.id, caseId, type: 'warn' },
      { active: false },
      { new: true }
    );

    if (!infraction) {
      return interaction.editReply({ content: `❌ Aucun avertissement avec le cas **#${caseId}** trouvé pour ${user.tag}.` });
    }

    await interaction.editReply({ embeds: [
      new EmbedBuilder().setColor(0x57F287)
        .setTitle('✅ Avertissement supprimé')
        .addFields(
          { name: 'Membre', value: `${user.tag}`, inline: true },
          { name: 'Cas',    value: `#${caseId}`, inline: true },
        ).setTimestamp()
    ]});
  },
};

module.exports = { warn, mute, unmute, kick, ban, unban, infractions, purge, unwarn };