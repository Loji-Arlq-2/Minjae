const {
  SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder,
  ActionRowBuilder, ButtonBuilder, ButtonStyle,
  StringSelectMenuBuilder, ChannelSelectMenuBuilder,
} = require('discord.js');
const { GuildConfig } = require('../../database/models');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('settings')
    .setDescription('Configurer les paramètres du serveur')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption(o => o.setName('module').setDescription('Module à configurer').setRequired(true)
      .addChoices({ name: '🛡️ Anti-Spam', value: 'antispam' })),

  async execute(interaction) {
    const module = interaction.options.getString('module');
    if (module === 'antispam') await showAntiSpamPanel(interaction);
  },
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PANEL ANTI-SPAM
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

async function showAntiSpamPanel(interaction) {
  let config = await GuildConfig.findOne({ guildId: interaction.guildId });
  if (!config) config = await GuildConfig.create({ guildId: interaction.guildId });

  const autoMod   = config.moderation?.autoMod || {};
  const enabled   = autoMod.enabled || false;
  const level     = autoMod.alertLevel || 'yellow';
  const sanctions = autoMod.sanctions || {};
  const ignored   = autoMod.ignoredChannels || [];

  const levelEmoji = { green: '🟢', yellow: '🟡', red: '🔴' };
  const levelLabel = { green: 'Vert (Léger)', yellow: 'Jaune (Modéré)', red: 'Rouge (Strict)' };
  const sanctionEmoji = { ignore: '✅', delete: '🗑️', warn: '⚠️', mute: '🔇', kick: '👢', ban: '🔨' };

  const embed = new EmbedBuilder()
    .setColor(level === 'green' ? 0x57F287 : level === 'yellow' ? 0xFFA500 : 0xFF0000)
    .setTitle('🛡️ Configuration Anti-Spam')
    .setDescription(`**Statut :** ${enabled ? '✅ Activé' : '❌ Désactivé'}\n**Niveau d\'alerte :** ${levelEmoji[level]} ${levelLabel[level]}`)
    .addFields(
      {
        name: '📋 Sanctions par type',
        value: [
          `📨 **Messages** : ${sanctionEmoji[sanctions.messages || 'warn']} \`${sanctions.messages || 'warn'}\``,
          `👥 **Mentions** : ${sanctionEmoji[sanctions.mentions || 'mute']} \`${sanctions.mentions || 'mute'}\``,
          `🔗 **Liens** : ${sanctionEmoji[sanctions.links || 'delete']} \`${sanctions.links || 'delete'}\``,
          `📎 **Embeds/Fichiers** : ${sanctionEmoji[sanctions.embeds || 'delete']} \`${sanctions.embeds || 'delete'}\``,
          `🔁 **Messages identiques** : ${sanctionEmoji[sanctions.duplicates || 'warn']} \`${sanctions.duplicates || 'warn'}\``,
          `🔠 **Majuscules** : ${sanctionEmoji[sanctions.caps || 'delete']} \`${sanctions.caps || 'delete'}\``,
          `😀 **Emojis** : ${sanctionEmoji[sanctions.emojis || 'delete']} \`${sanctions.emojis || 'delete'}\``,
        ].join('\n'),
      },
      {
        name: '🏠 Salons ignorés',
        value: ignored.length ? ignored.map(id => `<#${id}>`).join(', ') : '*Aucun*',
      }
    )
    .setFooter({ text: 'Utilise les boutons ci-dessous pour configurer' })
    .setTimestamp();

  // Ligne 1 — Activer/Désactiver + Niveau d'alerte
  const row1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('automod:toggle')
      .setLabel(enabled ? '❌ Désactiver' : '✅ Activer')
      .setStyle(enabled ? ButtonStyle.Danger : ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId('automod:level:green')
      .setLabel('🟢 Vert')
      .setStyle(level === 'green' ? ButtonStyle.Success : ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('automod:level:yellow')
      .setLabel('🟡 Jaune')
      .setStyle(level === 'yellow' ? ButtonStyle.Primary : ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('automod:level:red')
      .setLabel('🔴 Rouge')
      .setStyle(level === 'red' ? ButtonStyle.Danger : ButtonStyle.Secondary),
  );

  // Ligne 2 — Choisir le type de spam à configurer
  const row2 = new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId('automod:sanction')
      .setPlaceholder('⚙️ Configurer la sanction d\'un type...')
      .addOptions([
        { label: '📨 Messages en rafale',    value: 'messages',   emoji: '📨' },
        { label: '👥 Mentions excessives',   value: 'mentions',   emoji: '👥' },
        { label: '🔗 Liens',                 value: 'links',      emoji: '🔗' },
        { label: '📎 Embeds/Fichiers',       value: 'embeds',     emoji: '📎' },
        { label: '🔁 Messages identiques',   value: 'duplicates', emoji: '🔁' },
        { label: '🔠 Majuscules excessives', value: 'caps',       emoji: '🔠' },
        { label: '😀 Emojis excessifs',      value: 'emojis',     emoji: '😀' },
      ])
  );

  // Ligne 3 — Gérer les salons ignorés
  const row3 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('automod:ignoredchannels')
      .setLabel('🏠 Gérer les salons ignorés')
      .setStyle(ButtonStyle.Secondary),
  );

  await interaction.reply({
    embeds:     [embed],
    components: [row1, row2, row3],
    ephemeral:  true,
  });
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// EXPORTER LA FONCTION POUR LES INTERACTIONS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
module.exports.showAntiSpamPanel = showAntiSpamPanel;