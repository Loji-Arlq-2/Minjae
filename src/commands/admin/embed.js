const {
  SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder,
} = require('discord.js');
const { CustomEmbed, GuildConfig } = require('../../database/models');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('embed')
    .setDescription('Gérer les embeds personnalisés')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand(sub => sub
      .setName('create')
      .setDescription('Créer un nouvel embed')
      .addStringOption(o => o.setName('nom').setDescription('Nom unique de l\'embed').setRequired(true))
      .addStringOption(o => o.setName('description').setDescription('Description (utilise {user}, {server}, {count})').setRequired(true))
      .addStringOption(o => o.setName('titre').setDescription('Titre de l\'embed'))
      .addStringOption(o => o.setName('couleur').setDescription('Couleur hex ex: #5865F2'))
      .addStringOption(o => o.setName('image').setDescription('URL d\'une image ou d\'un GIF'))
      .addStringOption(o => o.setName('footer').setDescription('Texte du footer'))
    )
    .addSubcommand(sub => sub
      .setName('list')
      .setDescription('Voir tous les embeds créés')
    )
    .addSubcommand(sub => sub
      .setName('delete')
      .setDescription('Supprimer un embed')
      .addStringOption(o => o.setName('nom').setDescription('Nom de l\'embed à supprimer').setRequired(true))
    )
    .addSubcommand(sub => sub
      .setName('preview')
      .setDescription('Prévisualiser un embed')
      .addStringOption(o => o.setName('nom').setDescription('Nom de l\'embed').setRequired(true))
    )
    .addSubcommand(sub => sub
      .setName('show')
      .setDescription('Afficher la prévisualisation d\'un embed')
      .addStringOption(o => o.setName('nom').setDescription('Nom de l\'embed').setRequired(true))
    )
    .addSubcommand(sub => sub
      .setName('edit')
      .setDescription('Modifier un embed existant')
      .addStringOption(o => o.setName('nom').setDescription('Nom de l\'embed à modifier').setRequired(true))
    ),

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();

    // ── CREATE ──
    if (sub === 'create') {
      await interaction.deferReply({ ephemeral: true });

      const nom         = interaction.options.getString('nom').toLowerCase().replace(/\s/g, '-');
      const description = interaction.options.getString('description');
      const titre       = interaction.options.getString('titre');
      const couleur     = interaction.options.getString('couleur') || '#5865F2';
      const image       = interaction.options.getString('image');
      const footer      = interaction.options.getString('footer');

      // Vérifier si le nom existe déjà
      const existing = await CustomEmbed.findOne({ guildId: interaction.guildId, name: nom });
      if (existing) return interaction.editReply({ content: `❌ Un embed avec le nom \`${nom}\` existe déjà !` });

      await CustomEmbed.create({
        guildId:     interaction.guildId,
        name:        nom,
        title:       titre,
        description,
        color:       couleur,
        image,
        footer,
      });

      // Prévisualisation
      const previewEmbed = buildEmbed({ title: titre, description, color: couleur, image, footer }, interaction.member);

      await interaction.editReply({
        content: `✅ Embed **\`${nom}\`** créé avec succès ! Voici la prévisualisation :`,
        embeds: [previewEmbed],
      });
    }

    // ── LIST ──
    if (sub === 'list') {
      await interaction.deferReply({ ephemeral: true });

      const embeds = await CustomEmbed.find({ guildId: interaction.guildId }).sort({ createdAt: -1 });

      if (!embeds.length) return interaction.editReply({ content: 'ℹ️ Aucun embed créé pour l\'instant.' });

      const embed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle('📋 Liste des embeds')
        .setDescription(embeds.map((e, i) =>
          `**${i + 1}.** \`${e.name}\` ${e.title ? `— *${e.title}*` : ''}`
        ).join('\n'))
        .setFooter({ text: `${embeds.length} embed(s) au total` })
        .setTimestamp();

      await interaction.editReply({ embeds: [embed] });
    }

    // ── DELETE ──
    if (sub === 'delete') {
      await interaction.deferReply({ ephemeral: true });

      const nom    = interaction.options.getString('nom').toLowerCase().replace(/\s/g, '-');
      const result = await CustomEmbed.findOneAndDelete({ guildId: interaction.guildId, name: nom });

      if (!result) return interaction.editReply({ content: `❌ Aucun embed avec le nom \`${nom}\` trouvé.` });

      await interaction.editReply({ content: `✅ Embed **\`${nom}\`** supprimé.` });
    }

    // ── PREVIEW ──
    if (sub === 'preview') {
      await interaction.deferReply({ ephemeral: true });

      const nom    = interaction.options.getString('nom').toLowerCase().replace(/\s/g, '-');
      const embedData = await CustomEmbed.findOne({ guildId: interaction.guildId, name: nom });

      if (!embedData) return interaction.editReply({ content: `❌ Aucun embed avec le nom \`${nom}\` trouvé.` });

      const previewEmbed = buildEmbed(embedData, interaction.member);
      await interaction.editReply({ content: `👁️ Prévisualisation de **\`${nom}\`** :`, embeds: [previewEmbed] });
    }

    // ── SHOW ──
    if (sub === 'show') {
      await interaction.deferReply({ ephemeral: true });

      const nom       = interaction.options.getString('nom').toLowerCase().replace(/\s/g, '-');
      const embedData = await CustomEmbed.findOne({ guildId: interaction.guildId, name: nom });

      if (!embedData) return interaction.editReply({ content: `❌ Aucun embed avec le nom \`${nom}\` trouvé.` });

      const preview = buildEmbed(embedData, interaction.member);
      await interaction.editReply({
        content: `👁️ Prévisualisation de **\`${nom}\`** :`,
        embeds:  [preview],
      });
    }

    // ── EDIT ──
    if (sub === 'edit') {
      await interaction.deferReply({ ephemeral: true });

      const nom       = interaction.options.getString('nom').toLowerCase().replace(/\s/g, '-');
      const embedData = await CustomEmbed.findOne({ guildId: interaction.guildId, name: nom });

      if (!embedData) return interaction.editReply({ content: `❌ Aucun embed avec le nom \`${nom}\` trouvé.` });

      const preview = buildEmbed(embedData, interaction.member);

      const { StringSelectMenuBuilder, ActionRowBuilder } = require('discord.js');
      const selectMenu = new StringSelectMenuBuilder()
        .setCustomId(`embed:edit:${nom}`)
        .setPlaceholder('Que souhaitez-vous modifier ?')
        .addOptions([
          { label: '✏️ Nom',         value: 'name',        description: 'Changer le nom de l\'embed' },
          { label: '📌 Titre',       value: 'title',       description: 'Changer le titre' },
          { label: '📝 Description', value: 'description', description: 'Changer la description' },
          { label: '🖼️ Image/GIF',   value: 'image',       description: 'Changer l\'image ou le GIF' },
          { label: '📋 Footer',      value: 'footer',      description: 'Changer le footer' },
          { label: '🎨 Couleur',     value: 'color',       description: 'Changer la couleur' },
        ]);

      const row = new ActionRowBuilder().addComponents(selectMenu);

      await interaction.editReply({
        content: `✏️ Modification de **\`${nom}\`** — Prévisualisation actuelle :`,
        embeds:  [preview],
        components: [row],
      });
    }
  },
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// HELPER : construire l'embed
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function buildEmbed(data, member) {
  const guild = member?.guild;
  let description = data.description || '';

  // Remplacer les variables
  description = description
    .replace(/{user}/g,   member ? `<@${member.id}>` : '@utilisateur')
    .replace(/{server}/g, guild?.name || 'Serveur')
    .replace(/{count}/g,  guild?.memberCount || '0')
    .replace(/{username}/g, member?.user?.username || 'utilisateur');

  const embed = new EmbedBuilder()
    .setColor(data.color || '#5865F2')
    .setDescription(description);

  if (data.title)  embed.setTitle(data.title);
  if (data.image)  embed.setImage(data.image);
  if (data.footer) embed.setFooter({ text: data.footer });

  return embed;
}

module.exports.buildEmbed = buildEmbed;