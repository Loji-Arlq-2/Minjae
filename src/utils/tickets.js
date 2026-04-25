const {
  EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
  StringSelectMenuBuilder, ModalBuilder, TextInputBuilder, TextInputStyle,
  ChannelType, PermissionsBitField,
} = require('discord.js');
const { Ticket, TicketCounter, GuildConfig } = require('../database/models');

async function getTicketNumber(guildId) {
  const counter = await TicketCounter.findOneAndUpdate(
    { guildId },
    { $inc: { count: 1 } },
    { upsert: true, new: true }
  );
  return counter.count;
}

async function createTicketPanel(channel, panelData, guildConfig) {
  const embed = new EmbedBuilder()
    .setColor(panelData.color || 0x5865F2)
    .setTitle(panelData.title || '🎫 Support')
    .setDescription(panelData.description || 'Clique sur le bouton ci-dessous pour ouvrir un ticket.')
    .setFooter({ text: 'Système de tickets avancé' });

if (panelData.gif) embed.setImage(panelData.gif);

  let component;

  if (panelData.types && panelData.types.length > 1) {
    const select = new StringSelectMenuBuilder()
      .setCustomId(`ticket:open:${panelData.panelId}`)
      .setPlaceholder('Sélectionne le type de ticket...')
      .addOptions(panelData.types.map(t => ({
        label:       t.label,
        description: t.description,
        emoji:       t.emoji,
        value:       t.id,
      })));
    component = new ActionRowBuilder().addComponents(select);
  } else {
    const btn = new ButtonBuilder()
      .setCustomId(`ticket:open:${panelData.panelId}:default`)
      .setLabel('📩 Ouvrir un ticket')
      .setStyle(ButtonStyle.Primary);
    component = new ActionRowBuilder().addComponents(btn);
  }

  const msg = await channel.send({ embeds: [embed], components: [component] });
  return msg.id;
}

async function openTicket({ guild, user, panelData, typeId, subject, config }) {
  const existing = await Ticket.findOne({
    guildId:  guild.id,
    userId:   user.id,
    status:   { $in: ['open', 'claimed'] },
    panelId:  panelData.panelId,
  });

  if (existing) {
    const ch = guild.channels.cache.get(existing.channelId);
    return { error: `Tu as déjà un ticket ouvert : ${ch ? `<#${ch.id}>` : '(introuvable)'}` };
  }

  const ticketNum  = await getTicketNumber(guild.id);
  const typeData   = panelData.types?.find(t => t.id === typeId) || panelData.types?.[0];
  const categoryId = config.tickets.category;
  const staffRoles = typeData?.staffRoles?.length ? typeData.staffRoles : [config.tickets.supportRole];

  const permOverwrites = [
    { id: guild.roles.everyone.id, deny: [PermissionsBitField.Flags.ViewChannel] },
    { id: user.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.AttachFiles, PermissionsBitField.Flags.EmbedLinks] },
  ];

  for (const roleId of staffRoles.filter(Boolean)) {
    permOverwrites.push({ id: roleId, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.ManageMessages] });
  }

  const channel = await guild.channels.create({
    name:     `ticket-${String(ticketNum).padStart(4, '0')}-${user.username}`,
    type:     ChannelType.GuildText,
    parent:   categoryId || undefined,
    permissionOverwrites: permOverwrites,
    topic:    `Ticket #${ticketNum} | ${user.tag} | ${typeData?.label || 'Support'}`,
  });

  const ticket = await Ticket.create({
    guildId:      guild.id,
    channelId:    channel.id,
    userId:       user.id,
    panelId:      panelData.panelId,
    typeId:       typeId || 'default',
    ticketNumber: ticketNum,
    subject:      subject || typeData?.label,
    status:       'open',
  });

  const embed = new EmbedBuilder()
    .setColor(0x57F287)
    .setTitle(`🎫 Ticket #${ticketNum} — ${typeData?.label || 'Support'}`)
    .setDescription([
      `Bonjour <@${user.id}>, bienvenue dans ton ticket !`,
      '',
      subject ? `**📝 Sujet :** ${subject}` : '',
      '',
      '**Notre équipe te répondra dans les plus brefs délais.**',
      '',
      typeData?.description ? `ℹ️ ${typeData.description}` : '',
    ].filter(l => l !== undefined).join('\n'))
    .addFields({ name: '📅 Ouvert le', value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: true })
    .setFooter({ text: `Ticket #${ticketNum}` })
    .setTimestamp();

  const staffMentions = staffRoles.filter(Boolean).map(r => `<@&${r}>`).join(' ');
  const controlRow    = buildControlRow(ticket._id.toString(), false);

  await channel.send({
    content:    `<@${user.id}>${staffMentions ? ` | ${staffMentions}` : ''}`,
    embeds:     [embed],
    components: [controlRow],
  });

  await logTicketAction(guild, config, { action: 'open', ticket, user, channel });

  return { channel, ticket };
}

function buildControlRow(ticketId, claimed) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`ticket:claim:${ticketId}`)
      .setLabel(claimed ? '✅ Pris en charge' : '🙋 Prendre en charge')
      .setStyle(claimed ? ButtonStyle.Success : ButtonStyle.Primary)
      .setDisabled(claimed),
    new ButtonBuilder()
      .setCustomId(`ticket:close:${ticketId}`)
      .setLabel('🔒 Fermer')
      .setStyle(ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId(`ticket:adduser:${ticketId}`)
      .setLabel('➕ Ajouter')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`ticket:note:${ticketId}`)
      .setLabel('📋 Note interne')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`ticket:priority:${ticketId}`)
      .setLabel('⚡ Priorité')
      .setStyle(ButtonStyle.Secondary),
  );
}

async function closeTicket({ channel, ticket, closer, reason, guild, config }) {
  ticket.status     = 'closed';
  ticket.closedAt   = new Date();
  ticket.closedBy   = closer.id;
  ticket.closeReason= reason || 'Aucune raison';
  await ticket.save();

  const transcript = await generateTranscript(channel, ticket);

  const creator = await guild.members.fetch(ticket.userId).catch(() => null);
  if (creator) {
    const dmEmbed = new EmbedBuilder()
      .setColor(0xFF6B6B)
      .setTitle(`🔒 Ticket #${ticket.ticketNumber} fermé`)
      .addFields(
        { name: 'Serveur',   value: guild.name, inline: true },
        { name: 'Fermé par', value: `${closer.tag}`, inline: true },
        { name: 'Raison',    value: reason || 'Aucune' },
      );

    if (ticket.ratingScore === undefined) {
      const ratingRow = new ActionRowBuilder().addComponents(
        ...[1, 2, 3, 4, 5].map(n =>
          new ButtonBuilder()
            .setCustomId(`ticket:rate:${ticket._id}:${n}`)
            .setLabel('⭐'.repeat(n))
            .setStyle(ButtonStyle.Secondary)
        )
      );
      await creator.send({ embeds: [dmEmbed], components: [ratingRow], files: transcript ? [transcript] : [] }).catch(() => {});
    } else {
      await creator.send({ embeds: [dmEmbed], files: transcript ? [transcript] : [] }).catch(() => {});
    }
  }

  await logTicketAction(guild, config, { action: 'close', ticket, user: closer, channel });
  setTimeout(() => channel.delete().catch(() => {}), 5000);
}

async function generateTranscript(channel, ticket) {
  const { AttachmentBuilder } = require('discord.js');

  try {
    const messages = await channel.messages.fetch({ limit: 100 });
    const sorted   = [...messages.values()].reverse();

    let html = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<title>Transcript — Ticket #${ticket.ticketNumber}</title>
<style>
  body { background: #36393f; color: #dcddde; font-family: Whitney, Helvetica, Arial, sans-serif; margin: 0; padding: 20px; }
  .header { background: #2f3136; padding: 20px; border-radius: 8px; margin-bottom: 20px; }
  .header h1 { color: #fff; margin: 0 0 5px; }
  .message { display: flex; margin: 10px 0; padding: 10px; border-radius: 4px; }
  .message:hover { background: #32353b; }
  .avatar { width: 40px; height: 40px; border-radius: 50%; margin-right: 12px; background: #5865f2; display: flex; align-items: center; justify-content: center; color: #fff; font-weight: bold; flex-shrink: 0; }
  .author { font-weight: 600; color: #fff; }
  .timestamp { color: #72767d; font-size: 12px; margin-left: 8px; }
  .content { color: #dcddde; margin-top: 2px; white-space: pre-wrap; word-break: break-word; }
</style>
</head>
<body>
<div class="header">
  <h1>🎫 Ticket #${ticket.ticketNumber}</h1>
  <p>📅 Ouvert : ${ticket.openedAt?.toLocaleString('fr-FR')}</p>
  <p>🔒 Fermé  : ${ticket.closedAt?.toLocaleString('fr-FR')}</p>
</div>`;

    for (const msg of sorted) {
      if (msg.author.bot) continue;
      const initial = msg.author.username[0]?.toUpperCase() || '?';
      const date    = msg.createdAt.toLocaleString('fr-FR');
      html += `
<div class="message">
  <div class="avatar">${initial}</div>
  <div>
    <span class="author">${msg.author.username}</span>
    <span class="timestamp">${date}</span>
    <div class="content">${msg.content?.replace(/</g,'&lt;').replace(/>/g,'&gt;') || ''}</div>
  </div>
</div>`;
    }

    html += '</body></html>';
    const buffer = Buffer.from(html, 'utf-8');
    return new AttachmentBuilder(buffer, { name: `transcript-${ticket.ticketNumber}.html` });
  } catch { return null; }
}

async function logTicketAction(guild, config, { action, ticket, user, channel }) {
  const logChannel = guild.channels.cache.get(config?.tickets?.logsChannel);
  if (!logChannel) return;

  const colors = { open: 0x57F287, close: 0xFF6B6B, claim: 0x5865F2 };
  const labels = { open: '📩 Ticket ouvert', close: '🔒 Ticket fermé', claim: '🙋 Ticket pris en charge' };

  const embed = new EmbedBuilder()
    .setColor(colors[action] || 0x7289DA)
    .setTitle(labels[action] || action)
    .addFields(
      { name: 'Ticket',      value: `#${ticket.ticketNumber} — <#${channel?.id || ticket.channelId}>`, inline: true },
      { name: 'Utilisateur', value: `<@${ticket.userId}>`, inline: true },
      { name: action === 'open' ? 'Ouvert par' : 'Par', value: `<@${user.id}>`, inline: true },
    )
    .setTimestamp();

  if (action === 'close' && ticket.closeReason) {
    embed.addFields({ name: 'Raison', value: ticket.closeReason });
  }

  await logChannel.send({ embeds: [embed] }).catch(() => {});
}

module.exports = { createTicketPanel, openTicket, closeTicket, buildControlRow, generateTranscript };