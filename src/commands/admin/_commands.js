const {
  SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ChannelType,
} = require('discord.js');
const { GuildConfig, Ticket } = require('../../database/models');
const { createTicketPanel } = require('../../utils/tickets');

const ticketPanel = {
  data: new SlashCommandBuilder()
    .setName('ticket-embed')
    .setDescription('Créer un panel de tickets dans ce salon')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption(o => o.setName('titre').setDescription('Titre du panel').setRequired(true))
    .addStringOption(o => o.setName('description').setDescription('Description').setRequired(true))
    .addStringOption(o => o.setName('types').setDescription('Types séparés par | ex: Support|Partenariat|Bug').setRequired(true))
    .addStringOption(o => o.setName('emojis').setDescription('Emojis pour chaque type séparés par | ex: 🛠️|🤝|🐛'))
    .addStringOption(o => o.setName('couleur').setDescription('Couleur hex ex: #5865F2'))
    .addStringOption(o => o.setName('gif').setDescription('URL d\'un GIF à afficher dans le panel')),

  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });

    let config = await GuildConfig.findOne({ guildId: interaction.guildId });
    if (!config) config = await GuildConfig.create({ guildId: interaction.guildId });

    const titre    = interaction.options.getString('titre');
    const desc     = interaction.options.getString('description');
    const typesRaw = interaction.options.getString('types').split('|').map(t => t.trim());
    const emojis   = (interaction.options.getString('emojis') || '').split('|').map(e => e.trim());
    const color    = interaction.options.getString('couleur') || '#5865F2';
    const gif      = interaction.options.getString('gif');

    const panelId = Math.random().toString(36).slice(2, 10);
    const types   = typesRaw.map((label, i) => ({
      id:          label.toLowerCase().replace(/\s/g, '_'),
      label,
      emoji:       emojis[i] || '🎫',
      description: `Ouvrir un ticket : ${label}`,
      staffRoles:  [],
    }));

    const panelData = { panelId, channelId: interaction.channelId, title: titre, description: desc, color, gif, types };
    const msgId     = await createTicketPanel(interaction.channel, panelData, config);
    panelData.messageId = msgId;

    config.tickets = config.tickets || {};
    config.tickets.panels = config.tickets.panels || [];
    config.tickets.panels.push(panelData);
    config.markModified('tickets');
    await config.save();

    await interaction.editReply({ content: `✅ Panel créé avec ${types.length} type(s) de tickets.` });
  },
};

const ticketConfig = {
  data: new SlashCommandBuilder()
    .setName('ticket-config')
    .setDescription('Configurer le système de tickets')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addChannelOption(o => o.setName('categorie').setDescription('Catégorie pour les tickets').addChannelTypes(ChannelType.GuildCategory))
    .addChannelOption(o => o.setName('logs').setDescription('Salon de logs tickets'))
    .addRoleOption(o => o.setName('support_role').setDescription('Rôle support par défaut')),

  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });

    let config = await GuildConfig.findOne({ guildId: interaction.guildId });
    if (!config) config = await GuildConfig.create({ guildId: interaction.guildId });

    if (!config.tickets) config.tickets = {};
    const category = interaction.options.getChannel('categorie');
    const logs     = interaction.options.getChannel('logs');
    const role     = interaction.options.getRole('support_role');

    if (category) config.tickets.category    = category.id;
    if (logs)     config.tickets.logsChannel  = logs.id;
    if (role)     config.tickets.supportRole  = role.id;

    config.markModified('tickets');
    await config.save();

    await interaction.editReply({ content: '✅ Configuration tickets mise à jour !' });
  },
};

const ticketList = {
  data: new SlashCommandBuilder()
    .setName('ticket-list')
    .setDescription('Voir les tickets ouverts')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addStringOption(o => o.setName('statut').setDescription('Filtrer par statut').addChoices(
      { name: 'Ouverts',       value: 'open' },
      { name: 'Pris en charge',value: 'claimed' },
      { name: 'Fermés',        value: 'closed' },
    )),

  async execute(interaction) {
    const status = interaction.options.getString('statut') || 'open';
    await interaction.deferReply({ ephemeral: true });

    const tickets = await Ticket.find({ guildId: interaction.guildId, status }).sort({ openedAt: -1 }).limit(20);

    if (!tickets.length) return interaction.editReply({ content: `ℹ️ Aucun ticket avec le statut \`${status}\`.` });

    const priorityEmoji = { low: '🟢', medium: '🟡', high: '🟠', urgent: '🔴' };

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setTitle(`🎫 Tickets — ${status}`)
      .setDescription(tickets.map(t =>
        `${priorityEmoji[t.priority] || '🟡'} **#${t.ticketNumber}** <#${t.channelId}> → <@${t.userId}> | ${t.subject || 'Sans sujet'}`
      ).join('\n'))
      .setFooter({ text: `${tickets.length} ticket(s) affiché(s)` });

    await interaction.editReply({ embeds: [embed] });
  },
};

const captchaConfig = {
  data: new SlashCommandBuilder()
    .setName('captcha-config')
    .setDescription('Configurer le système de vérification captcha')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addBooleanOption(o => o.setName('activer').setDescription('Activer/désactiver').setRequired(true))
    .addChannelOption(o => o.setName('salon').setDescription('Salon de vérification'))
    .addRoleOption(o => o.setName('role_non_verifie').setDescription('Rôle avant vérification'))
    .addRoleOption(o => o.setName('role_verifie').setDescription('Rôle après vérification'))
    .addBooleanOption(o => o.setName('kick_echec').setDescription('Kick si echec du captcha'))
    .addIntegerOption(o => o.setName('tentatives').setDescription('Nombre max tentatives').setMinValue(1).setMaxValue(10))
    .addIntegerOption(o => o.setName('timeout').setDescription('Temps en minutes pour réaliser le captcha (défaut: 5)').setMinValue(1).setMaxValue(60)),

  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });

    let config = await GuildConfig.findOne({ guildId: interaction.guildId });
    if (!config) config = await GuildConfig.create({ guildId: interaction.guildId });
    if (!config.captcha) config.captcha = {};

    config.captcha.enabled = interaction.options.getBoolean('activer');
    const salon = interaction.options.getChannel('salon');
    const unver = interaction.options.getRole('role_non_verifie');
    const ver   = interaction.options.getRole('role_verifie');
    const kick  = interaction.options.getBoolean('kick_echec');
    const tries = interaction.options.getInteger('tentatives');
    const timeout = interaction.options.getInteger('timeout');
    if (salon) config.captcha.channelId     = salon.id;
    if (unver) config.captcha.unverifiedRole = unver.id;
    if (ver)   config.captcha.verifiedRole   = ver.id;
    if (kick !== null) config.captcha.kickOnFail = kick;
    if (tries) config.captcha.maxAttempts   = tries;
    const timeoutMin = interaction.options.getInteger('timeout');
    if (timeoutMin) config.captcha.timeout = timeoutMin * 60000;

    config.markModified('captcha');
    await config.save();

    const { EmbedBuilder } = require('discord.js');
const logConfig = await GuildConfig.findOne({ guildId: interaction.guildId });
const logChannelId = logConfig?.logs?.captcha || logConfig?.logs?.global;

if (logChannelId) {
  const logChannel = interaction.guild.channels.cache.get(logChannelId);
  if (logChannel) {
    const logEmbed = new EmbedBuilder()
      .setColor(config.captcha.enabled ? 0x57F287 : 0xFF6B6B)
      .setTitle(config.captcha.enabled ? '✅ Captcha activé' : '❌ Captcha désactivé')
      .addFields(
        { name: '👤 Par',    value: `<@${interaction.user.id}> (\`${interaction.user.tag}\`)`, inline: true },
        { name: '📅 Le',     value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: true },
      )
      .setTimestamp();
    await logChannel.send({ embeds: [logEmbed] }).catch(() => {});
  }
}

await interaction.editReply({ content: `✅ Captcha **${config.captcha.enabled ? 'activé' : 'désactivé'}** !` });
  },
};

const logsConfig = {
  data: new SlashCommandBuilder()
    .setName('logs-config')
    .setDescription('Configurer les salons de logs')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addChannelOption(o => o.setName('global').setDescription('Logs global (reçoit tout)'))
    .addChannelOption(o => o.setName('messages').setDescription('Logs messages'))
    .addChannelOption(o => o.setName('membres').setDescription('Logs arrivées et départs'))
    .addChannelOption(o => o.setName('invitations').setDescription('Logs invitations'))
    .addChannelOption(o => o.setName('mise_a_jour_membre').setDescription('Logs rôles et pseudos'))
    .addChannelOption(o => o.setName('roles').setDescription('Logs rôles'))
    .addChannelOption(o => o.setName('salons').setDescription('Logs salons'))
    .addChannelOption(o => o.setName('threads').setDescription('Logs threads'))
    .addChannelOption(o => o.setName('vocal').setDescription('Logs vocal'))
    .addChannelOption(o => o.setName('serveur').setDescription('Logs modifications serveur'))
    .addChannelOption(o => o.setName('moderation').setDescription('Logs modération'))
    .addChannelOption(o => o.setName('emojis').setDescription('Logs emojis'))
    .addChannelOption(o => o.setName('autocollants').setDescription('Logs autocollants'))
    .addChannelOption(o => o.setName('tickets').setDescription('Logs tickets'))
    .addChannelOption(o => o.setName('captcha').setDescription('Logs captcha'))
    .addChannelOption(o => o.setName('boost').setDescription('Logs boost')),

  async execute(interaction) {
    await interaction.reply({ content: '⏳ Configuration en cours...', ephemeral: true });

    let config = await GuildConfig.findOne({ guildId: interaction.guildId });
    if (!config) config = await GuildConfig.create({ guildId: interaction.guildId });
    if (!config.logs) config.logs = {};

    const mapping = {
      global:            'global',
      messages:          'messages',
      membres:           'members',
      invitations:       'invites',
      mise_a_jour_membre:'memberUpdate',
      roles:             'roles',
      salons:            'channels',
      threads:           'threads',
      vocal:             'voice',
      serveur:           'server',
      moderation:        'moderation',
      emojis:            'emoji',
      autocollants:      'stickers',
      tickets:           'tickets',
      captcha:           'captcha',
      boost:             'boost',
    };

    for (const [option, key] of Object.entries(mapping)) {
      const ch = interaction.options.getChannel(option);
      if (ch) config.logs[key] = ch.id;
    }

    config.markModified('logs');
    await config.save();

    await interaction.editReply({ content: '✅ Salons de logs mis à jour !' }).catch(() =>
  interaction.followUp({ content: '✅ Salons de logs mis à jour !', ephemeral: true })
);
  },
};

const serverinfo = {
  data: new SlashCommandBuilder()
    .setName('serverinfo')
    .setDescription('Informations sur le serveur'),

  async execute(interaction) {
    const g = interaction.guild;

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setTitle(g.name)
      .setThumbnail(g.iconURL({ dynamic: true }))
      .addFields(
        { name: '👑 Propriétaire', value: `<@${g.ownerId}>`, inline: true },
        { name: '👥 Membres',      value: `${g.memberCount}`, inline: true },
        { name: '📅 Créé le',      value: `<t:${Math.floor(g.createdTimestamp / 1000)}:D>`, inline: true },
        { name: '💬 Salons',       value: `${g.channels.cache.size}`, inline: true },
        { name: '🎭 Rôles',        value: `${g.roles.cache.size}`, inline: true },
        { name: '😀 Emojis',       value: `${g.emojis.cache.size}`, inline: true },
        { name: '🌟 Boost',        value: `Niveau ${g.premiumTier} (${g.premiumSubscriptionCount} boosts)`, inline: true },
      )
      .setFooter({ text: `ID: ${g.id}` })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};

const userinfo = {
  data: new SlashCommandBuilder()
    .setName('userinfo')
    .setDescription('Informations sur un membre')
    .addUserOption(o => o.setName('membre').setDescription('Membre')),

  async execute(interaction) {
    const target = interaction.options.getMember('membre') || interaction.member;
    const user   = target.user;
    const { Infraction } = require('../../database/models');

    const warnCount = await Infraction.countDocuments({ guildId: interaction.guildId, userId: user.id, type: 'warn', active: true });
    const banCount  = await Infraction.countDocuments({ guildId: interaction.guildId, userId: user.id, type: 'ban' });
    const roles     = target.roles.cache.filter(r => r.id !== interaction.guild.roles.everyone.id);

    const embed = new EmbedBuilder()
      .setColor(target.displayHexColor || 0x5865F2)
      .setTitle(user.username)
      .setThumbnail(user.displayAvatarURL({ dynamic: true }))
      .addFields(
        { name: '🆔 ID',        value: user.id, inline: true },
        { name: '📅 Inscrit',   value: `<t:${Math.floor(user.createdTimestamp / 1000)}:R>`, inline: true },
        { name: '📥 A rejoint', value: target.joinedAt ? `<t:${Math.floor(target.joinedTimestamp / 1000)}:R>` : 'Inconnu', inline: true },
        { name: '⚠️ Warnings',  value: `${warnCount}`, inline: true },
        { name: '🔨 Bans',      value: `${banCount}`, inline: true },
        { name: '🎭 Rôles',     value: roles.size ? roles.map(r => `<@&${r.id}>`).join(', ').slice(0, 1024) : 'Aucun' },
      )
      .setFooter({ text: user.bot ? '🤖 Bot' : '👤 Humain' });

    await interaction.reply({ embeds: [embed] });
  },
};

module.exports = { ticketPanel, ticketConfig, ticketList, captchaConfig, logsConfig, serverinfo, userinfo };