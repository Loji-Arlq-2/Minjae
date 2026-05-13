const {
  SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder,
} = require('discord.js');
const { ShopItem, Inventory } = require('../../database/models');
const { getConfig, getWallet, formatMoney, removeMoney } = require('../../utils/economy');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('shop')
    .setDescription('Gérer la boutique du serveur')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand(sub => sub
      .setName('list')
      .setDescription('Voir les articles disponibles')
    )
    .addSubcommand(sub => sub
      .setName('add')
      .setDescription('Ajouter un article à la boutique')
      .addStringOption(o => o.setName('nom').setDescription('Nom de l\'article').setRequired(true))
      .addIntegerOption(o => o.setName('prix').setDescription('Prix de l\'article').setRequired(true).setMinValue(1))
      .addStringOption(o => o.setName('description').setDescription('Description de l\'article'))
      .addStringOption(o => o.setName('emoji').setDescription('Emoji de l\'article'))
      .addIntegerOption(o => o.setName('stock').setDescription('Stock disponible (-1 = illimité)'))
      .addRoleOption(o => o.setName('role').setDescription('Rôle attribué à l\'achat'))
    )
    .addSubcommand(sub => sub
      .setName('remove')
      .setDescription('Supprimer un article de la boutique')
      .addStringOption(o => o.setName('nom').setDescription('Nom de l\'article').setRequired(true))
    )
    .addSubcommand(sub => sub
      .setName('buy')
      .setDescription('Acheter un article')
      .addStringOption(o => o.setName('article').setDescription('Nom de l\'article').setRequired(true))
      .addIntegerOption(o => o.setName('quantite').setDescription('Quantité').setMinValue(1))
    ),

  async execute(interaction) {
    const sub    = interaction.options.getSubcommand();
    const config = await getConfig(interaction.guildId);
    await interaction.deferReply({ ephemeral: sub !== 'list' });

    // ── LIST ──
    if (sub === 'list') {
      const items = await ShopItem.find({ guildId: interaction.guildId }).sort({ price: 1 });

      if (!items.length) return interaction.editReply({ content: 'ℹ️ La boutique est vide.' });

      const embed = new EmbedBuilder()
        .setColor(0xFFD700)
        .setTitle(`🛒 Boutique — ${interaction.guild.name}`)
        .setDescription(items.map((item, i) =>
          `**${i + 1}.** ${item.emoji} **${item.name}** — ${formatMoney(item.price, config)}\n` +
          `╰ ${item.description}${item.stock !== -1 ? ` • Stock: ${item.stock}` : ''}${item.roleReward ? ` • 🎭 <@&${item.roleReward}>` : ''}`
        ).join('\n\n'))
        .setFooter({ text: `${items.length} article(s) disponible(s)` })
        .setTimestamp();

      await interaction.editReply({ embeds: [embed] });
    }

    // ── ADD ──
    if (sub === 'add') {
      const nom         = interaction.options.getString('nom');
      const prix        = interaction.options.getInteger('prix');
      const description = interaction.options.getString('description') || 'Aucune description';
      const emoji       = interaction.options.getString('emoji') || '📦';
      const stock       = interaction.options.getInteger('stock') ?? -1;
      const role        = interaction.options.getRole('role');

      const existing = await ShopItem.findOne({ guildId: interaction.guildId, name: nom });
      if (existing) return interaction.editReply({ content: `❌ Un article avec le nom \`${nom}\` existe déjà.` });

      await ShopItem.create({
        guildId:     interaction.guildId,
        name:        nom,
        description,
        price:       prix,
        emoji,
        stock,
        roleReward:  role?.id || null,
      });

      await interaction.editReply({ content: `✅ Article **${emoji} ${nom}** ajouté à la boutique pour ${formatMoney(prix, config)} !` });
    }

    // ── REMOVE ──
    if (sub === 'remove') {
      const nom    = interaction.options.getString('nom');
      const result = await ShopItem.findOneAndDelete({ guildId: interaction.guildId, name: nom });

      if (!result) return interaction.editReply({ content: `❌ Article \`${nom}\` introuvable.` });
      await interaction.editReply({ content: `✅ Article **${nom}** supprimé de la boutique.` });
    }

    // ── BUY ──
    if (sub === 'buy') {
      const nom      = interaction.options.getString('article');
      const quantite = interaction.options.getInteger('quantite') || 1;

      const item = await ShopItem.findOne({ guildId: interaction.guildId, name: nom });
      if (!item) return interaction.editReply({ content: `❌ Article \`${nom}\` introuvable.` });

      if (item.stock !== -1 && item.stock < quantite) {
        return interaction.editReply({ content: `❌ Stock insuffisant. Disponible : **${item.stock}**` });
      }

      const totalPrice = item.price * quantite;
      const wallet     = await getWallet(interaction.guildId, interaction.user.id);

      if (wallet.balance < totalPrice) {
        return interaction.editReply({ content: `❌ Solde insuffisant. Tu as ${formatMoney(wallet.balance, config)} mais l'achat coûte ${formatMoney(totalPrice, config)}.` });
      }

      await removeMoney(interaction.guildId, interaction.user.id, totalPrice);

      // Mettre à jour le stock
      if (item.stock !== -1) {
        item.stock -= quantite;
        await item.save();
      }

      // Ajouter à l'inventaire
      const existing = await Inventory.findOne({ guildId: interaction.guildId, userId: interaction.user.id, itemName: item.name });
      if (existing) {
        existing.quantity += quantite;
        await existing.save();
      } else {
        await Inventory.create({
          guildId:   interaction.guildId,
          userId:    interaction.user.id,
          itemId:    item._id,
          itemName:  item.name,
          itemEmoji: item.emoji,
          quantity:  quantite,
        });
      }

      // Attribuer le rôle si configuré
      if (item.roleReward) {
        const member = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
        if (member) await member.roles.add(item.roleReward).catch(() => {});
      }

      const embed = new EmbedBuilder()
        .setColor(0x57F287)
        .setTitle('✅ Achat effectué !')
        .addFields(
          { name: 'Article',  value: `${item.emoji} ${item.name} x${quantite}`, inline: true },
          { name: 'Prix',     value: formatMoney(totalPrice, config), inline: true },
          { name: 'Solde restant', value: formatMoney(wallet.balance - totalPrice, config), inline: true },
        )
        .setTimestamp();

      await interaction.editReply({ embeds: [embed] });
    }
  },
};