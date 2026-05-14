const {
  SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ChannelType,
} = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('move')
    .setDescription('Déplacer des membres d\'un salon vocal')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand(sub => sub
      .setName('all')
      .setDescription('Déplacer tous les membres d\'un salon vocal vers un autre')
      .addChannelOption(o => o
        .setName('source')
        .setDescription('Salon vocal source')
        .addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildStageVoice)
        .setRequired(true)
      )
      .addChannelOption(o => o
        .setName('destination')
        .setDescription('Salon vocal de destination')
        .addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildStageVoice)
        .setRequired(true)
      )
    ),

  async execute(interaction) {
    const sub         = interaction.options.getSubcommand();
    const source      = interaction.options.getChannel('source');
    const destination = interaction.options.getChannel('destination');

    await interaction.deferReply({ ephemeral: true });

    if (source.id === destination.id) {
      return interaction.editReply({ content: '❌ Le salon source et le salon de destination sont identiques !' });
    }

    // Récupérer les membres dans le salon source
    const members = source.members;

    if (!members.size) {
      return interaction.editReply({ content: `❌ Aucun membre dans <#${source.id}> !` });
    }

    let moved  = 0;
    let failed = 0;

    for (const [, member] of members) {
      try {
        await member.voice.setChannel(destination);
        moved++;
      } catch {
        failed++;
      }
    }

    const embed = new EmbedBuilder()
      .setColor(moved > 0 ? 0x57F287 : 0xFF6B6B)
      .setTitle('🔀 Déplacement vocal')
      .addFields(
        { name: '📤 Source',      value: `<#${source.id}>`, inline: true },
        { name: '📥 Destination', value: `<#${destination.id}>`, inline: true },
        { name: '✅ Déplacés',    value: `**${moved}** membre(s)`, inline: true },
        { name: '❌ Échoués',     value: `**${failed}** membre(s)`, inline: true },
      )
      .setFooter({ text: `Par ${interaction.user.tag}` })
      .setTimestamp();

    await interaction.editReply({ embeds: [embed] });
  },
};