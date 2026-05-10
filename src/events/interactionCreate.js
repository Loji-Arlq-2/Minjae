const {
  EmbedBuilder, ModalBuilder, TextInputBuilder, TextInputStyle,
  ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle,
  ChannelSelectMenuBuilder,
} = require('discord.js');
const { GuildConfig, Ticket } = require('../database/models');
const { openTicket, closeTicket, buildControlRow } = require('../utils/tickets');
const { verifyCaptcha } = require('../utils/captcha');
const { showAntiSpamPanel } = require('../commands/admin/settings');
const { loadAllCommands, sendHelpPage } = require('../commands/admin/help');
const { CustomEmbed } = require('../database/models');

module.exports = {
  name: 'interactionCreate',
  async execute(interaction, client) {

    // ── Slash Commands ──
    if (interaction.isChatInputCommand()) {
      const command = client.commands.get(interaction.commandName);
      if (!command) return;
      try {
        const cooldown = client.cooldowns.get(`${interaction.commandName}:${interaction.user.id}`);
        if (cooldown && Date.now() < cooldown) {
          return interaction.reply({ content: `⏳ Attends encore **${((cooldown - Date.now()) / 1000).toFixed(1)}s**.`, ephemeral: true });
        }
        if (command.cooldown) {
          client.cooldowns.set(`${interaction.commandName}:${interaction.user.id}`, Date.now() + command.cooldown * 1000);
          setTimeout(() => client.cooldowns.delete(`${interaction.commandName}:${interaction.user.id}`), command.cooldown * 1000);
        }
        await command.execute(interaction, client);
      } catch (err) {
        console.error(err);
        const msg = { content: '❌ Une erreur est survenue.', ephemeral: true };
        if (interaction.replied || interaction.deferred) await interaction.followUp(msg);
        else await interaction.reply(msg);
      }
      return;
    }

    const config = await GuildConfig.findOne({ guildId: interaction.guildId });

    // ── Boutons Tickets ──
    if (interaction.isButton() && interaction.customId.startsWith('ticket:')) {
      const [, action, ...rest] = interaction.customId.split(':');

      if (action === 'open') {
        const panelId = rest[0];
        const typeId  = rest[1];
        const panel   = config?.tickets?.panels?.find(p => p.panelId === panelId);
        if (!panel) return interaction.reply({ content: '❌ Panel introuvable.', ephemeral: true });

        const modal = new ModalBuilder()
          .setCustomId(`ticket:modal:${panelId}:${typeId || 'default'}`)
          .setTitle('📝 Nouveau ticket')
          .addComponents(new ActionRowBuilder().addComponents(
            new TextInputBuilder()
              .setCustomId('subject')
              .setLabel('Quel est le sujet de votre ticket ?')
              .setStyle(TextInputStyle.Short)
              .setRequired(true)
              .setMaxLength(100)
          ));
        return interaction.showModal(modal);
      }

      if (action === 'close') {
        const ticketId = rest[0];
        const ticket   = await Ticket.findById(ticketId);
        if (!ticket) return interaction.reply({ content: '❌ Ticket introuvable.', ephemeral: true });

        const modal = new ModalBuilder()
          .setCustomId(`ticket:closemodal:${ticketId}`)
          .setTitle('🔒 Fermer le ticket')
          .addComponents(new ActionRowBuilder().addComponents(
            new TextInputBuilder()
              .setCustomId('reason')
              .setLabel('Raison de la fermeture (optionnel)')
              .setStyle(TextInputStyle.Short)
              .setRequired(false)
          ));
        return interaction.showModal(modal);
      }

      if (action === 'claim') {
        const ticketId = rest[0];
        await Ticket.findByIdAndUpdate(ticketId, { status: 'claimed', claimedBy: interaction.user.id }, { new: true });
        const row = buildControlRow(ticketId, true);
        await interaction.update({ components: [row] });
        await interaction.channel.send({ embeds: [
          new EmbedBuilder()
            .setColor(0x57F287)
            .setDescription(`✅ <@${interaction.user.id}> a pris en charge ce ticket.`)
            .setTimestamp()
        ]});
        return;
      }

      if (action === 'rate') {
        const [ticketId, score] = rest;
        await Ticket.findByIdAndUpdate(ticketId, { ratingScore: parseInt(score) });
        await interaction.reply({ content: `⭐ Merci pour ton avis (${score}/5) !`, ephemeral: true });
        await interaction.message.edit({ components: [] });
        return;
      }

      if (action === 'priority') {
        const ticketId = rest[0];
        const select = new StringSelectMenuBuilder()
          .setCustomId(`ticket:setpriority:${ticketId}`)
          .setPlaceholder('Choisir une priorité')
          .addOptions([
            { label: '🟢 Basse',   value: 'low' },
            { label: '🟡 Normale', value: 'medium' },
            { label: '🟠 Haute',   value: 'high' },
            { label: '🔴 Urgente', value: 'urgent' },
          ]);
        return interaction.reply({ components: [new ActionRowBuilder().addComponents(select)], ephemeral: true });
      }
    }

    // ── Select Menu Embed Edit ──
    if (interaction.isStringSelectMenu() && interaction.customId.startsWith('embed:edit:')) {
      const embedName = interaction.customId.split(':')[2];
      const field     = interaction.values[0];

      const labels = {
        name:        '✏️ Nouveau nom',
        title:       '📌 Nouveau titre',
        description: '📝 Nouvelle description',
        image:       '🖼️ Nouvelle URL image/GIF',
        footer:      '📋 Nouveau footer',
        color:       '🎨 Nouvelle couleur hex (ex: #FF0000)',
      };

      const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require('discord.js');
      const modal = new ModalBuilder()
        .setCustomId(`embed:editmodal:${embedName}:${field}`)
        .setTitle(`Modifier — ${labels[field]}`)
        .addComponents(new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId('value')
            .setLabel(labels[field])
            .setStyle(field === 'description' ? TextInputStyle.Paragraph : TextInputStyle.Short)
            .setRequired(field !== 'title' && field !== 'footer' && field !== 'image')
            .setMaxLength(field === 'description' ? 2000 : 256)
        ));

      return interaction.showModal(modal);
    }

    // ── Boutons Help ──
    if (interaction.isButton() && interaction.customId.startsWith('help:')) {
      const [, action, currentPage] = interaction.customId.split(':');
      const page     = parseInt(currentPage);
      const commands = loadAllCommands();

      if (action === 'prev') await sendHelpPage(interaction, commands, page - 1, true);
      if (action === 'next') await sendHelpPage(interaction, commands, page + 1, true);
      return;
    }

    // ── Boutons Anti-Spam ──
    if (interaction.isButton() && interaction.customId.startsWith('automod:')) {
      const [, action, value] = interaction.customId.split(':');
      let cfg = await GuildConfig.findOne({ guildId: interaction.guildId });
      if (!cfg) cfg = await GuildConfig.create({ guildId: interaction.guildId });
      if (!cfg.moderation) cfg.moderation = {};
      if (!cfg.moderation.autoMod) cfg.moderation.autoMod = {};

      if (action === 'toggle') {
        cfg.moderation.autoMod.enabled = !cfg.moderation.autoMod.enabled;
        cfg.markModified('moderation');
        await cfg.save();
        await showAntiSpamPanel(interaction);
        return;
      }

      if (action === 'level') {
        cfg.moderation.autoMod.alertLevel = value;
        cfg.markModified('moderation');
        await cfg.save();
        await showAntiSpamPanel(interaction);
        return;
      }

      if (action === 'ignoredchannels') {
        const row = new ActionRowBuilder().addComponents(
          new ChannelSelectMenuBuilder()
            .setCustomId('automod:setchannels')
            .setPlaceholder('Sélectionne les salons à ignorer...')
            .setMinValues(0)
            .setMaxValues(10)
        );
        await interaction.reply({ content: '🏠 Sélectionne les salons à ignorer :', components: [row], ephemeral: true });
        return;
      }
    }

    // ── Select Menu Tickets ──
    if (interaction.isStringSelectMenu()) {
      if (interaction.customId.startsWith('ticket:open:')) {
        const panelId = interaction.customId.split(':')[2];
        const typeId  = interaction.values[0];
        const panel   = config?.tickets?.panels?.find(p => p.panelId === panelId);
        if (!panel) return interaction.reply({ content: '❌ Panel introuvable.', ephemeral: true });

        const modal = new ModalBuilder()
          .setCustomId(`ticket:modal:${panelId}:${typeId}`)
          .setTitle('📝 Nouveau ticket')
          .addComponents(new ActionRowBuilder().addComponents(
            new TextInputBuilder()
              .setCustomId('subject')
              .setLabel('Quel est le sujet de votre ticket ?')
              .setStyle(TextInputStyle.Short)
              .setRequired(true)
              .setMaxLength(100)
          ));
        return interaction.showModal(modal);
      }

      if (interaction.customId.startsWith('ticket:setpriority:')) {
        const ticketId = interaction.customId.split(':')[2];
        const priority = interaction.values[0];
        await Ticket.findByIdAndUpdate(ticketId, { priority });
        const labels = { low: '🟢 Basse', medium: '🟡 Normale', high: '🟠 Haute', urgent: '🔴 Urgente' };
        await interaction.update({ content: `✅ Priorité : **${labels[priority]}**`, components: [] });
        return;
      }

      // ── Select Menu Anti-Spam ──
      if (interaction.customId === 'automod:sanction') {
        const spamType = interaction.values[0];
        const labels   = {
          messages: '📨 Messages en rafale', mentions: '👥 Mentions', links: '🔗 Liens',
          embeds: '📎 Embeds/Fichiers', duplicates: '🔁 Messages identiques',
          caps: '🔠 Majuscules', emojis: '😀 Emojis',
        };

        const sanctionSelect = new StringSelectMenuBuilder()
          .setCustomId(`automod:setsanction:${spamType}`)
          .setPlaceholder('Choisir une sanction...')
          .addOptions([
            { label: '✅ Ignorer',         value: 'ignore' },
            { label: '🗑️ Supprimer',       value: 'delete' },
            { label: '⚠️ Avertissement',   value: 'warn'   },
            { label: '🔇 Mute temporaire', value: 'mute'   },
            { label: '👢 Kick',            value: 'kick'   },
            { label: '🔨 Ban',             value: 'ban'    },
          ]);

        await interaction.reply({
          content: `⚙️ Choisir la sanction pour **${labels[spamType]}** :`,
          components: [new ActionRowBuilder().addComponents(sanctionSelect)],
          ephemeral: true,
        });
        return;
      }

      if (interaction.customId.startsWith('automod:setsanction:')) {
        const spamType = interaction.customId.split(':')[2];
        const sanction = interaction.values[0];

        let cfg = await GuildConfig.findOne({ guildId: interaction.guildId });
        if (!cfg.moderation) cfg.moderation = {};
        if (!cfg.moderation.autoMod) cfg.moderation.autoMod = {};
        if (!cfg.moderation.autoMod.sanctions) cfg.moderation.autoMod.sanctions = {};

        cfg.moderation.autoMod.sanctions[spamType] = sanction;
        cfg.markModified('moderation');
        await cfg.save();

        await interaction.reply({ content: `✅ Sanction mise à jour !`, ephemeral: true });
        return;
      }
    }

    // ── Channel Select Anti-Spam ──
    if (interaction.isChannelSelectMenu() && interaction.customId === 'automod:setchannels') {
      const channelIds = interaction.values;

      let cfg = await GuildConfig.findOne({ guildId: interaction.guildId });
      if (!cfg.moderation) cfg.moderation = {};
      if (!cfg.moderation.autoMod) cfg.moderation.autoMod = {};

      cfg.moderation.autoMod.ignoredChannels = channelIds;
      cfg.markModified('moderation');
      await cfg.save();

      await interaction.reply({
        content: `✅ Salons ignorés mis à jour : ${channelIds.length ? channelIds.map(id => `<#${id}>`).join(', ') : '*Aucun*'}`,
        ephemeral: true,
      });
      return;
    }

    // ── Modals ──
    if (interaction.isModalSubmit()) {
      if (interaction.customId.startsWith('ticket:modal:')) {
        const [, , panelId, typeId] = interaction.customId.split(':');
        const subject = interaction.fields.getTextInputValue('subject');
        const panel   = config?.tickets?.panels?.find(p => p.panelId === panelId);

        await interaction.deferReply({ ephemeral: true });
        const result = await openTicket({
          guild: interaction.guild, user: interaction.user,
          panelData: panel, typeId, subject, config,
        });

        if (result.error) return interaction.editReply({ content: `❌ ${result.error}` });
        return interaction.editReply({ content: `✅ Ticket ouvert : <#${result.channel.id}>` });
      }

      if (interaction.customId.startsWith('ticket:closemodal:')) {
        const ticketId = interaction.customId.split(':')[2];
        const reason   = interaction.fields.getTextInputValue('reason') || 'Aucune raison';
        const ticket   = await Ticket.findById(ticketId);
        if (!ticket) return interaction.reply({ content: '❌ Ticket introuvable.', ephemeral: true });

        await interaction.deferReply({ ephemeral: true });
        await closeTicket({ channel: interaction.channel, ticket, closer: interaction.user, reason, guild: interaction.guild, config });
        return interaction.editReply({ content: '✅ Ticket fermé.' });
      }

      // ── Modal Embed Edit ──
      if (interaction.customId.startsWith('embed:editmodal:')) {
        const [, , embedName, field] = interaction.customId.split(':');
        const value = interaction.fields.getTextInputValue('value');

        await interaction.deferReply({ ephemeral: true });

        const embedData = await CustomEmbed.findOne({ guildId: interaction.guildId, name: embedName });
        if (!embedData) return interaction.editReply({ content: `❌ Embed introuvable.` });

        // Mettre à jour le champ
        if (field === 'name') {
          const newName = value.toLowerCase().replace(/\s/g, '-');
          const existing = await CustomEmbed.findOne({ guildId: interaction.guildId, name: newName });
          if (existing) return interaction.editReply({ content: `❌ Un embed avec le nom \`${newName}\` existe déjà.` });
          embedData.name = newName;
        } else if (field === 'title')       { embedData.title       = value || null; }
        else if (field === 'description')   { embedData.description = value; }
        else if (field === 'image')         { embedData.image       = value || null; }
        else if (field === 'footer')        { embedData.footer      = value || null; }
        else if (field === 'color')         { embedData.color       = value || '#5865F2'; }

        await embedData.save();

        const { buildEmbed } = require('../commands/admin/embed');
        const preview = buildEmbed(embedData, interaction.member);

        await interaction.editReply({
          content: `✅ Embed **\`${embedData.name}\`** mis à jour ! Nouvelle prévisualisation :`,
          embeds:  [preview],
        });
      }
    }
  },
};