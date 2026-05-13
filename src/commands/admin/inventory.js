const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getConfig, formatMoney } = require('../../utils/economy');
const { Inventory } = require('../../database/models');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('inventory')
    .setDescription('Voir son inventaire ou celui d\'un membre')
    .addUserOption(o => o.setName('membre').setDescription('Membre')),

  async execute(interaction) {
    await interaction.deferReply();

    const user   = interaction.options.getUser('membre') || interaction.user;
    const config = await getConfig(interaction.guildId);
    const items  = await Inventory.find({ guildId: interaction.guildId, userId: user.id });

    if (!items.length) {
      return interaction.editReply({ content: `ℹ️ ${user.id === interaction.user.id ? 'Tu n\'as' : `<@${user.id}> n'a`} aucun article dans son inventaire.` });
    }

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setTitle(`🎒 Inventaire de ${user.username}`)
      .setThumbnail(user.displayAvatarURL())
      .setDescription(items.map((item, i) =>
        `**${i + 1}.** ${item.itemEmoji} **${item.itemName}** — x${item.quantity}\n` +
        `╰ Obtenu le <t:${Math.floor(item.boughtAt.getTime() / 1000)}:D>`
      ).join('\n\n'))
      .setFooter({ text: `${items.length} article(s) au total` })
      .setTimestamp();

    await interaction.editReply({ embeds: [embed] });
  },
};