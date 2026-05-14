const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const { CustomEmbed, GuildConfig } = require('../../database/models');
const { buildEmbed } = require('./embed');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('boost')
    .setDescription('Configurer le message de boost')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand(sub => sub
      .setName('setup')
      .setDescription('Configurer le message de boost')
      .addStringOption(o => o.setName('embed').setDescription('Nom de l\'embed à utiliser').setRequired(true))
      .addChannelOption(o => o.setName('salon').setDescription('Salon où envoyer le message').setRequired(true))
    )
    .addSubcommand(sub => sub
      .setName('disable')
      .setDescription('Désactiver le message de boost')
    ),

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    await interaction.deferReply({ ephemeral: true });

    let config = await GuildConfig.findOne({ guildId: interaction.guildId });
    if (!config) config = await GuildConfig.create({ guildId: interaction.guildId });
    if (!config.boost) config.boost = {};

    if (sub === 'setup') {
      const embedName = interaction.options.getString('embed').toLowerCase().replace(/\s/g, '-');
      const salon     = interaction.options.getChannel('salon');

      const embedData = await CustomEmbed.findOne({ guildId: interaction.guildId, name: embedName });
      if (!embedData) return interaction.editReply({ content: `❌ Aucun embed avec le nom \`${embedName}\` trouvé. Crée-en un avec \`/embed create\`.` });

      config.boost.enabled   = true;
      config.boost.channelId = salon.id;
      config.boost.embedName = embedName;
      config.markModified('boost');
      await config.save();

      const preview = buildEmbed(embedData, interaction.member);
      await interaction.editReply({
        content: `✅ Message de boost configuré dans <#${salon.id}> avec l\'embed \`${embedName}\` !\n\n👁️ Prévisualisation :`,
        embeds: [preview],
      });
    }

    if (sub === 'disable') {
      config.boost.enabled = false;
      config.markModified('boost');
      await config.save();
      await interaction.editReply({ content: '✅ Message de boost désactivé.' });
    }
  },
};