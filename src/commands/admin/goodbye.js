const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { CustomEmbed, GuildConfig } = require('../../database/models');
const { buildEmbed } = require('./embed');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('goodbye')
    .setDescription('Configurer le message d\'au revoir')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand(sub => sub
      .setName('setup')
      .setDescription('Configurer le message d\'au revoir')
      .addStringOption(o => o.setName('embed').setDescription('Nom de l\'embed à utiliser').setRequired(true))
      .addChannelOption(o => o.setName('salon').setDescription('Salon où envoyer le message').setRequired(true))
    )
    .addSubcommand(sub => sub
      .setName('disable')
      .setDescription('Désactiver le message d\'au revoir')
    ),

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    await interaction.deferReply({ ephemeral: true });

    let config = await GuildConfig.findOne({ guildId: interaction.guildId });
    if (!config) config = await GuildConfig.create({ guildId: interaction.guildId });
    if (!config.goodbye) config.goodbye = {};

    if (sub === 'setup') {
      const embedName = interaction.options.getString('embed').toLowerCase().replace(/\s/g, '-');
      const salon     = interaction.options.getChannel('salon');

      const embedData = await CustomEmbed.findOne({ guildId: interaction.guildId, name: embedName });
      if (!embedData) return interaction.editReply({ content: `❌ Aucun embed avec le nom \`${embedName}\` trouvé. Crée-en un avec \`/embed create\`.` });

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

    if (sub === 'disable') {
      config.goodbye.enabled = false;
      config.markModified('goodbye');
      await config.save();
      await interaction.editReply({ content: '✅ Message d\'au revoir désactivé.' });
    }
  },
};