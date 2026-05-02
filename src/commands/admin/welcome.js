const {
  SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder,
} = require('discord.js');
const { CustomEmbed, GuildConfig } = require('../../database/models');
const { buildEmbed } = require('./embed');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('welcome')
    .setDescription('Configurer les messages de bienvenue et d\'au revoir')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand(sub => sub
      .setName('setup')
      .setDescription('Configurer le message de bienvenue')
      .addStringOption(o => o.setName('embed').setDescription('Nom de l\'embed à utiliser').setRequired(true))
      .addChannelOption(o => o.setName('salon').setDescription('Salon où envoyer le message').setRequired(true))
    )
    .addSubcommand(sub => sub
      .setName('goodbye')
      .setDescription('Configurer le message d\'au revoir')
      .addStringOption(o => o.setName('embed').setDescription('Nom de l\'embed à utiliser').setRequired(true))
      .addChannelOption(o => o.setName('salon').setDescription('Salon où envoyer le message').setRequired(true))
    )
    .addSubcommand(sub => sub
      .setName('disable')
      .setDescription('Désactiver les messages de bienvenue ou d\'au revoir')
      .addStringOption(o => o.setName('type').setDescription('Type à désactiver').setRequired(true)
        .addChoices(
          { name: 'Bienvenue', value: 'welcome' },
          { name: 'Au revoir', value: 'goodbye' },
          { name: 'Les deux',  value: 'both' },
        )
      )
    ),

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    await interaction.deferReply({ ephemeral: true });

    let config = await GuildConfig.findOne({ guildId: interaction.guildId });
    if (!config) config = await GuildConfig.create({ guildId: interaction.guildId });
    if (!config.welcome) config.welcome = {};

    // ── SETUP BIENVENUE ──
    if (sub === 'setup') {
      const embedName = interaction.options.getString('embed').toLowerCase().replace(/\s/g, '-');
      const salon     = interaction.options.getChannel('salon');

      const embedData = await CustomEmbed.findOne({ guildId: interaction.guildId, name: embedName });
      if (!embedData) return interaction.editReply({ content: `❌ Aucun embed avec le nom \`${embedName}\` trouvé. Crée-en un avec \`/embed create\`.` });

      config.welcome.enabled   = true;
      config.welcome.channelId = salon.id;
      config.welcome.embedName = embedName;
      config.markModified('welcome');
      await config.save();

      const preview = buildEmbed(embedData, interaction.member);
      await interaction.editReply({
        content: `✅ Message de bienvenue configuré dans <#${salon.id}> avec l\'embed \`${embedName}\` !\n\n👁️ Prévisualisation :`,
        embeds: [preview],
      });
    }

    // ── SETUP AU REVOIR ──
    if (sub === 'goodbye') {
      const embedName = interaction.options.getString('embed').toLowerCase().replace(/\s/g, '-');
      const salon     = interaction.options.getChannel('salon');

      const embedData = await CustomEmbed.findOne({ guildId: interaction.guildId, name: embedName });
      if (!embedData) return interaction.editReply({ content: `❌ Aucun embed avec le nom \`${embedName}\` trouvé. Crée-en un avec \`/embed create\`.` });

      if (!config.goodbye) config.goodbye = {};
      config.goodbye.enabled   = true;
      config.goodbye.channelId = salon.id;
      config.goodbye.embedName = embedName;
      config.markModified('goodbye');
      await config.save();

      const preview = buildEmbed(embedData, interaction.member);
      await interaction.editReply({
        content: `✅ Message d\'au revoir configuré dans <#${salon.id}> avec l\'embed \`${embedName}\` !\n\n👁️ Prévisualisation :`,
        embeds: [preview],
      });
    }

    // ── DISABLE ──
    if (sub === 'disable') {
      const type = interaction.options.getString('type');

      if (type === 'welcome' || type === 'both') {
        config.welcome.enabled = false;
        config.markModified('welcome');
      }
      if (type === 'goodbye' || type === 'both') {
        if (!config.goodbye) config.goodbye = {};
        config.goodbye.enabled = false;
        config.markModified('goodbye');
      }

      await config.save();
      await interaction.editReply({ content: `✅ Messages **${type === 'both' ? 'de bienvenue et d\'au revoir' : type === 'welcome' ? 'de bienvenue' : 'd\'au revoir'}** désactivés.` });
    }
  },
};