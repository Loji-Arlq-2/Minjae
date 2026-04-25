const { EmbedBuilder, AuditLogEvent } = require('discord.js');
const { GuildConfig } = require('../database/models');

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// HELPER : envoyer dans le bon salon + log-global
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

async function sendLog(guild, logType, embed) {
  const config = await GuildConfig.findOne({ guildId: guild.id });
  if (!config?.logs) return;

  const sent = new Set();

  // Envoyer dans le salon spécifique
  if (config.logs[logType]) {
    const channel = guild.channels.cache.get(config.logs[logType]);
    if (channel) {
      await channel.send({ embeds: [embed] }).catch(() => {});
      sent.add(config.logs[logType]);
    }
  }

  // Envoyer dans #log-global (si différent du salon spécifique)
  if (config.logs.global && !sent.has(config.logs.global)) {
    const globalChannel = guild.channels.cache.get(config.logs.global);
    if (globalChannel) await globalChannel.send({ embeds: [embed] }).catch(() => {});
  }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MESSAGES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

async function logMessageDelete(message) {
  if (!message.guild || message.author?.bot) return;

  const embed = new EmbedBuilder()
    .setColor(0xFF6B6B)
    .setTitle('🗑️ Message supprimé')
    .addFields(
      { name: 'Auteur',  value: `<@${message.author?.id}> (\`${message.author?.tag}\`)`, inline: true },
      { name: 'Salon',   value: `<#${message.channel.id}>`, inline: true },
      { name: 'Contenu', value: message.content?.slice(0, 1024) || '*[pas de contenu textuel]*' },
    )
    .setFooter({ text: `ID: ${message.id}` })
    .setTimestamp();

  if (message.attachments?.size) {
    embed.addFields({ name: `📎 Pièces jointes (${message.attachments.size})`, value: message.attachments.map(a => a.url).join('\n').slice(0, 1024) });
  }

  await sendLog(message.guild, 'messages', embed);
}

async function logMessageUpdate(oldMsg, newMsg) {
  if (!newMsg.guild || newMsg.author?.bot) return;
  if (oldMsg.content === newMsg.content) return;

  const embed = new EmbedBuilder()
    .setColor(0xFFA500)
    .setTitle('✏️ Message modifié')
    .setURL(newMsg.url)
    .addFields(
      { name: 'Auteur',   value: `<@${newMsg.author?.id}> (\`${newMsg.author?.tag}\`)`, inline: true },
      { name: 'Salon',    value: `<#${newMsg.channel.id}>`, inline: true },
      { name: '❌ Avant', value: oldMsg.content?.slice(0, 1020) || '*vide*' },
      { name: '✅ Après', value: newMsg.content?.slice(0, 1020) || '*vide*' },
    )
    .setFooter({ text: `ID: ${newMsg.id}` })
    .setTimestamp();

  await sendLog(newMsg.guild, 'messages', embed);
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MEMBRES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

async function logMemberJoin(member) {
  const embed = new EmbedBuilder()
    .setColor(0x57F287)
    .setTitle('✅ Membre rejoint')
    .setThumbnail(member.user.displayAvatarURL())
    .addFields(
      { name: 'Utilisateur', value: `<@${member.id}> (\`${member.user.tag}\`)`, inline: true },
      { name: 'Compte créé', value: `<t:${Math.floor(member.user.createdTimestamp / 1000)}:R>`, inline: true },
      { name: 'Membres',     value: `\`${member.guild.memberCount}\``, inline: true },
    )
    .setFooter({ text: `ID: ${member.id}` })
    .setTimestamp();

  await sendLog(member.guild, 'members', embed);
}

async function logMemberLeave(member) {
  let action = '🚪 Membre parti';
  let color  = 0xFF6B6B;

  try {
    await new Promise(r => setTimeout(r, 1000));
    const audit = await member.guild.fetchAuditLogs({ limit: 1, type: AuditLogEvent.MemberKick });
    const entry  = audit.entries.first();
    if (entry?.target?.id === member.id && (Date.now() - entry.createdTimestamp) < 5000) {
      action = '👢 Membre expulsé (kick)';
      color  = 0xFF3B3B;
    }
  } catch {}

  const roles = member.roles.cache.filter(r => r.id !== member.guild.roles.everyone.id);

  const embed = new EmbedBuilder()
    .setColor(color)
    .setTitle(action)
    .setThumbnail(member.user.displayAvatarURL())
    .addFields(
      { name: 'Utilisateur', value: `<@${member.id}> (\`${member.user.tag}\`)`, inline: true },
      { name: 'A rejoint le',value: member.joinedAt ? `<t:${Math.floor(member.joinedTimestamp / 1000)}:R>` : 'Inconnu', inline: true },
      { name: 'Rôles',       value: roles.size ? roles.map(r => `<@&${r.id}>`).join(', ').slice(0, 1024) : '*Aucun*' },
    )
    .setFooter({ text: `ID: ${member.id}` })
    .setTimestamp();

  await sendLog(member.guild, 'members', embed);
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// INVITATIONS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

async function logInviteCreate(invite) {
  const embed = new EmbedBuilder()
    .setColor(0x57F287)
    .setTitle('✅ Invitation créée')
    .addFields(
      { name: 'Code',       value: invite.code, inline: true },
      { name: 'Créateur',   value: invite.inviter ? `<@${invite.inviter.id}>` : 'Inconnu', inline: true },
      { name: 'Salon',      value: `<#${invite.channel?.id}>`, inline: true },
      { name: 'Utilisations max', value: `${invite.maxUses || 'Illimité'}`, inline: true },
      { name: 'Expire dans',value: invite.maxAge ? `${invite.maxAge / 3600}h` : 'Jamais', inline: true },
    )
    .setTimestamp();

  await sendLog(invite.guild, 'invites', embed);
}

async function logInviteDelete(invite) {
  const embed = new EmbedBuilder()
    .setColor(0xFF6B6B)
    .setTitle('🗑️ Invitation supprimée')
    .addFields(
      { name: 'Code',  value: invite.code, inline: true },
      { name: 'Salon', value: `<#${invite.channel?.id}>`, inline: true },
    )
    .setTimestamp();

  await sendLog(invite.guild, 'invites', embed);
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MISE À JOUR MEMBRE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

async function logMemberRolesUpdate(oldMember, newMember) {
  const added   = newMember.roles.cache.filter(r => !oldMember.roles.cache.has(r.id));
  const removed = oldMember.roles.cache.filter(r => !newMember.roles.cache.has(r.id));

  if (!added.size && !removed.size) {
    // Vérifier changement de pseudo
    if (oldMember.nickname === newMember.nickname) return;

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setTitle('✏️ Pseudo modifié')
      .addFields(
        { name: 'Membre',   value: `<@${newMember.id}>`, inline: true },
        { name: '❌ Avant', value: oldMember.nickname || '*Aucun*', inline: true },
        { name: '✅ Après', value: newMember.nickname || '*Aucun*', inline: true },
      )
      .setFooter({ text: `ID: ${newMember.id}` })
      .setTimestamp();

    await sendLog(newMember.guild, 'memberUpdate', embed);
    return;
  }

  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle('🎭 Rôles modifiés')
    .addFields({ name: 'Membre', value: `<@${newMember.id}> (\`${newMember.user.tag}\`)`, inline: true })
    .setFooter({ text: `ID: ${newMember.id}` })
    .setTimestamp();

  if (added.size)   embed.addFields({ name: '✅ Rôles ajoutés',  value: added.map(r => `<@&${r.id}>`).join(', ') });
  if (removed.size) embed.addFields({ name: '❌ Rôles retirés',  value: removed.map(r => `<@&${r.id}>`).join(', ') });

  await sendLog(newMember.guild, 'memberUpdate', embed);
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// RÔLES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

async function logRoleCreate(role) {
  const embed = new EmbedBuilder()
    .setColor(0x57F287)
    .setTitle('✅ Rôle créé')
    .addFields(
      { name: 'Rôle',         value: `<@&${role.id}> (\`${role.name}\`)`, inline: true },
      { name: 'Couleur',      value: role.hexColor || '#000000', inline: true },
      { name: 'Mentionnable', value: role.mentionable ? 'Oui' : 'Non', inline: true },
      { name: 'Séparé',       value: role.hoist ? 'Oui' : 'Non', inline: true },
    )
    .setFooter({ text: `ID: ${role.id}` })
    .setTimestamp();
  await sendLog(role.guild, 'roles', embed);
}

async function logRoleDelete(role) {
  const embed = new EmbedBuilder()
    .setColor(0xFF6B6B)
    .setTitle('🗑️ Rôle supprimé')
    .addFields({ name: 'Rôle', value: `\`${role.name}\`` })
    .setFooter({ text: `ID: ${role.id}` })
    .setTimestamp();
  await sendLog(role.guild, 'roles', embed);
}

async function logRoleUpdate(oldRole, newRole) {
  const changes = [];
  if (oldRole.name !== newRole.name)   changes.push({ name: 'Nom',    value: `\`${oldRole.name}\` → \`${newRole.name}\``, inline: false });
  if (oldRole.color !== newRole.color) changes.push({ name: 'Couleur',value: `${oldRole.hexColor} → ${newRole.hexColor}`, inline: true });
  if (oldRole.hoist !== newRole.hoist) changes.push({ name: 'Séparé', value: newRole.hoist ? 'Oui' : 'Non', inline: true });
  if (oldRole.mentionable !== newRole.mentionable) changes.push({ name: 'Mentionnable', value: newRole.mentionable ? 'Oui' : 'Non', inline: true });
  if (!changes.length) return;

  const embed = new EmbedBuilder()
    .setColor(0xFFA500)
    .setTitle('✏️ Rôle modifié')
    .addFields({ name: 'Rôle', value: `<@&${newRole.id}>`, inline: true }, ...changes)
    .setFooter({ text: `ID: ${newRole.id}` })
    .setTimestamp();
  await sendLog(newRole.guild, 'roles', embed);
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SALONS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

async function logChannelCreate(channel) {
  if (!channel.guild) return;
  const embed = new EmbedBuilder()
    .setColor(0x57F287)
    .setTitle('✅ Salon créé')
    .addFields(
      { name: 'Nom',  value: `<#${channel.id}> (\`${channel.name}\`)`, inline: true },
      { name: 'Type', value: channel.type.toString(), inline: true },
    )
    .setFooter({ text: `ID: ${channel.id}` })
    .setTimestamp();
  await sendLog(channel.guild, 'channels', embed);
}

async function logChannelDelete(channel) {
  if (!channel.guild) return;
  const embed = new EmbedBuilder()
    .setColor(0xFF6B6B)
    .setTitle('🗑️ Salon supprimé')
    .addFields({ name: 'Nom', value: `\`${channel.name}\``, inline: true })
    .setFooter({ text: `ID: ${channel.id}` })
    .setTimestamp();
  await sendLog(channel.guild, 'channels', embed);
}

async function logChannelUpdate(oldChannel, newChannel) {
  if (!newChannel.guild) return;
  const changes = [];
  if (oldChannel.name !== newChannel.name) changes.push({ name: 'Nom', value: `\`${oldChannel.name}\` → \`${newChannel.name}\``, inline: false });
  if (oldChannel.topic !== newChannel.topic) changes.push({ name: 'Sujet', value: newChannel.topic || '*Retiré*', inline: false });
  if (!changes.length) return;

  const embed = new EmbedBuilder()
    .setColor(0xFFA500)
    .setTitle('✏️ Salon modifié')
    .addFields({ name: 'Salon', value: `<#${newChannel.id}>`, inline: true }, ...changes)
    .setFooter({ text: `ID: ${newChannel.id}` })
    .setTimestamp();
  await sendLog(newChannel.guild, 'channels', embed);
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// THREADS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

async function logThreadCreate(thread) {
  if (!thread.guild) return;
  const embed = new EmbedBuilder()
    .setColor(0x57F287)
    .setTitle('🧵 Thread créé')
    .addFields(
      { name: 'Nom',    value: thread.name, inline: true },
      { name: 'Salon',  value: `<#${thread.parentId}>`, inline: true },
    )
    .setFooter({ text: `ID: ${thread.id}` })
    .setTimestamp();
  await sendLog(thread.guild, 'threads', embed);
}

async function logThreadDelete(thread) {
  if (!thread.guild) return;
  const embed = new EmbedBuilder()
    .setColor(0xFF6B6B)
    .setTitle('🗑️ Thread supprimé')
    .addFields({ name: 'Nom', value: thread.name, inline: true })
    .setFooter({ text: `ID: ${thread.id}` })
    .setTimestamp();
  await sendLog(thread.guild, 'threads', embed);
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// VOCAL
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

async function logVoiceState(oldState, newState) {
  const member = newState.member || oldState.member;
  if (!member?.guild) return;

  let title, color, fields = [];

  if (!oldState.channelId && newState.channelId) {
    title = '🎙️ Connexion vocale';
    color = 0x57F287;
    fields.push({ name: 'Salon rejoint', value: `<#${newState.channelId}>`, inline: true });
  } else if (oldState.channelId && !newState.channelId) {
    title = '🔇 Déconnexion vocale';
    color = 0xFF6B6B;
    fields.push({ name: 'Salon quitté', value: `<#${oldState.channelId}>`, inline: true });
  } else if (oldState.channelId !== newState.channelId) {
    title = '🔀 Changement de salon vocal';
    color = 0xFFA500;
    fields.push(
      { name: 'Avant', value: `<#${oldState.channelId}>`, inline: true },
      { name: 'Après', value: `<#${newState.channelId}>`, inline: true },
    );
  } else {
    const changes = [];
    if (oldState.selfMute !== newState.selfMute) changes.push(newState.selfMute ? 'S\'est mis en sourdine' : 'A retiré la sourdine');
    if (oldState.selfDeaf !== newState.selfDeaf) changes.push(newState.selfDeaf ? 'S\'est mis en mode sourd' : 'A retiré le mode sourd');
    if (!changes.length) return;
    title = '🎚️ État vocal modifié';
    color = 0x7289DA;
    fields.push({ name: 'Changement', value: changes.join(', ') });
  }

  const embed = new EmbedBuilder()
    .setColor(color)
    .setTitle(title)
    .addFields(
      { name: 'Membre', value: `<@${member.id}> (\`${member.user.tag}\`)`, inline: true },
      ...fields,
    )
    .setFooter({ text: `ID: ${member.id}` })
    .setTimestamp();

  await sendLog(member.guild, 'voice', embed);
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SERVEUR
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

async function logGuildUpdate(oldGuild, newGuild) {
  const changes = [];
  if (oldGuild.name !== newGuild.name)               changes.push({ name: 'Nom',         value: `\`${oldGuild.name}\` → \`${newGuild.name}\``, inline: false });
  if (oldGuild.icon !== newGuild.icon)               changes.push({ name: 'Icône',       value: 'Modifiée', inline: true });
  if (oldGuild.description !== newGuild.description) changes.push({ name: 'Description', value: newGuild.description || 'Retirée', inline: false });
  if (oldGuild.verificationLevel !== newGuild.verificationLevel) changes.push({ name: 'Niveau de vérification', value: `${oldGuild.verificationLevel} → ${newGuild.verificationLevel}`, inline: true });
  if (!changes.length) return;

  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle('⚙️ Serveur modifié')
    .addFields(...changes)
    .setTimestamp();
  await sendLog(newGuild, 'server', embed);
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// ÉMOJIS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

async function logEmojiCreate(emoji) {
  const embed = new EmbedBuilder()
    .setColor(0x57F287)
    .setTitle('✅ Émoji créé')
    .setThumbnail(emoji.url)
    .addFields(
      { name: 'Nom',   value: emoji.name, inline: true },
      { name: 'Animé', value: emoji.animated ? 'Oui' : 'Non', inline: true },
    )
    .setFooter({ text: `ID: ${emoji.id}` })
    .setTimestamp();
  await sendLog(emoji.guild, 'emoji', embed);
}

async function logEmojiDelete(emoji) {
  const embed = new EmbedBuilder()
    .setColor(0xFF6B6B)
    .setTitle('🗑️ Émoji supprimé')
    .addFields({ name: 'Nom', value: emoji.name })
    .setFooter({ text: `ID: ${emoji.id}` })
    .setTimestamp();
  await sendLog(emoji.guild, 'emoji', embed);
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// AUTOCOLLANTS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

async function logStickerCreate(sticker) {
  const embed = new EmbedBuilder()
    .setColor(0x57F287)
    .setTitle('✅ Autocollant créé')
    .addFields(
      { name: 'Nom',         value: sticker.name, inline: true },
      { name: 'Description', value: sticker.description || 'Aucune', inline: true },
    )
    .setFooter({ text: `ID: ${sticker.id}` })
    .setTimestamp();
  await sendLog(sticker.guild, 'stickers', embed);
}

async function logStickerDelete(sticker) {
  const embed = new EmbedBuilder()
    .setColor(0xFF6B6B)
    .setTitle('🗑️ Autocollant supprimé')
    .addFields({ name: 'Nom', value: sticker.name })
    .setFooter({ text: `ID: ${sticker.id}` })
    .setTimestamp();
  await sendLog(sticker.guild, 'stickers', embed);
}

module.exports = {
  logMessageDelete, logMessageUpdate,
  logMemberJoin, logMemberLeave,
  logInviteCreate, logInviteDelete,
  logMemberRolesUpdate,
  logRoleCreate, logRoleDelete, logRoleUpdate,
  logChannelCreate, logChannelDelete, logChannelUpdate,
  logThreadCreate, logThreadDelete,
  logVoiceState,
  logGuildUpdate,
  logEmojiCreate, logEmojiDelete,
  logStickerCreate, logStickerDelete,
};