const {
  SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
} = require('discord.js');
const fs   = require('fs');
const path = require('path');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('help')
    .setDescription('Afficher toutes les commandes disponibles'),

  async execute(interaction) {
    const commands = loadAllCommands();
    await sendHelpPage(interaction, commands, 0, false);
  },
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CHARGER TOUTES LES COMMANDES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function loadAllCommands() {
  const commandsPath = path.join(__dirname, '..');
  const categories   = fs.readdirSync(commandsPath);
  const commands     = [];

  for (const category of categories) {
    const categoryPath = path.join(commandsPath, category);
    if (!fs.statSync(categoryPath).isDirectory()) continue;

    const files = fs.readdirSync(categoryPath).filter(f => f.endsWith('.js') && !f.startsWith('_'));
    for (const file of files) {
      try {
        const cmd = require(path.join(categoryPath, file));
        if (!cmd.data) continue;

        // Récupérer les sous-commandes si elles existent
        const subcommands = cmd.data.options?.filter(o => o.type === 1) || [];

        if (subcommands.length > 0) {
          for (const sub of subcommands) {
            commands.push({
              name:        `/${cmd.data.name} ${sub.name}`,
              description: sub.description || 'Aucune description',
              category:    category,
            });
          }
        } else {
          commands.push({
            name:        `/${cmd.data.name}`,
            description: cmd.data.description || 'Aucune description',
            category:    category,
          });
        }
      } catch { continue; }
    }
  }

  // Trier par ordre alphabétique
  return commands.sort((a, b) => a.name.localeCompare(b.name));
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// ENVOYER UNE PAGE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

async function sendHelpPage(interaction, commands, page, isUpdate) {
  const perPage    = 10;
  const totalPages = Math.ceil(commands.length / perPage);
  const start      = page * perPage;
  const slice      = commands.slice(start, start + perPage);

  const categoryEmojis = {
    admin:      '⚙️',
    moderation: '🛡️',
  };

  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle('📖 Liste des commandes')
    .setDescription(
      slice.map(cmd => {
        const emoji = categoryEmojis[cmd.category] || '📌';
        return `${emoji} **${cmd.name}**\n╰ ${cmd.description}`;
      }).join('\n\n')
    )
    .setFooter({ text: `Page ${page + 1}/${totalPages} • ${commands.length} commandes au total` })
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`help:prev:${page}`)
      .setLabel('◀ Précédent')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(page === 0),
    new ButtonBuilder()
      .setCustomId(`help:page:${page}`)
      .setLabel(`${page + 1} / ${totalPages}`)
      .setStyle(ButtonStyle.Primary)
      .setDisabled(true),
    new ButtonBuilder()
      .setCustomId(`help:next:${page}`)
      .setLabel('Suivant ▶')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(page >= totalPages - 1),
  );

  if (isUpdate) {
    await interaction.update({ embeds: [embed], components: [row] });
  } else {
    await interaction.reply({ embeds: [embed], components: [row], ephemeral: true });
  }
}

module.exports.loadAllCommands = loadAllCommands;
module.exports.sendHelpPage    = sendHelpPage;