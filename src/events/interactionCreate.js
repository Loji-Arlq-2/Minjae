const {
  EmbedBuilder, ModalBuilder, TextInputBuilder, TextInputStyle,
  ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle,
} = require('discord.js');
const { GuildConfig, Ticket } = require('../database/models');
const { openTicket, closeTicket, buildControlRow } = require('../utils/tickets');
const { verifyCaptcha } = require('../utils/captcha');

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
    }
  },
};