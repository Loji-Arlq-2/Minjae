const { EmbedBuilder, PermissionsBitField } = require('discord.js');
const { Infraction, GuildConfig } = require('../database/models');

async function getNextCaseId(guildId) {
  const config = await GuildConfig.findOneAndUpdate(
    { guildId },
    { $inc: { caseCounter: 1 } },
    { upsert: true, new: true }
  );
  return config.caseCounter;
}

function parseDuration(str) {
  const map = { s: 1000, m: 60000, h: 3600000, d: 86400000, j: 86400000, w: 604800000 };
  const match = str.match(/^(\d+)(s|m|h|d|j|w)$/i);
  if (!match) return null;
  return parseInt(match[1]) * (map[match[2].toLowerCase()] || 0);
}

function formatDuration(ms_val) {
  if (!ms_val) return 'Permanent';
  const d = Math.floor(ms_val / 86400000);
  const h = Math.floor((ms_val % 86400000) / 3600000);
  const m = Math.floor((ms_val % 3600000) / 60000);
  const s = Math.floor((ms_val % 60000) / 1000);
  const parts = [];
  if (d) parts.push(`${d}j`);
  if (h) parts.push(`${h}h`);
  if (m) parts.push(`${m}m`);
  if (s) parts.push(`${s}s`);
  return parts.join(' ') || '0s';
}

async function sendModLog(guild, data) {
  const config = await GuildConfig.findOne({ guildId: guild.id });
  if (!config?.logs?.moderation) return;

  const channel = guild.channels.cache.get(config.logs.moderation);
  if (!channel) return;

  const colors = { warn: 0xFFA500, mute: 0xFF6B00, kick: 0xFF3B3B, ban: 0xFF0000, unmute: 0x00FF7F, unban: 0x00BFFF };

  const embed = new EmbedBuilder()
    .setColor(colors[data.type] || 0x7289DA)
    .setTitle(`📋 Cas #${data.caseId} — ${data.type.toUpperCase()}`)
    .addFields(
      { name: '👤 Utilisateur', value: `<@${data.userId}> (\`${data.userId}\`)`, inline: true },
      { name: '🛡️ Modérateur',  value: `<@${data.modId}> (\`${data.modId}\`)`, inline: true },
      { name: '📝 Raison',      value: data.reason },
    )
    .setTimestamp();

  if (data.duration) embed.addFields({ name: '⏱️ Durée', value: formatDuration(data.duration), inline: true });

  await channel.send({ embeds: [embed] }).catch(() => {});
}

async function sendDM(user, embed) {
  try {
    await user.send({ embeds: [embed] });
  } catch { }
}

async function warnUser({ guild, target, moderator, reason }) {
  const caseId = await getNextCaseId(guild.id);

  const infraction = await Infraction.create({
    guildId: guild.id,
    userId:  target.id,
    modId:   moderator.id,
    type:    'warn',
    reason,
    caseId,
  });

  await sendModLog(guild, { type: 'warn', userId: target.id, modId: moderator.id, reason, caseId });

  const dmEmbed = new EmbedBuilder()
    .setColor(0xFFA500)
    .setTitle(`⚠️ Avertissement — ${guild.name}`)
    .setDescription(`Tu as reçu un avertissement.`)
    .addFields(
      { name: 'Raison', value: reason },
      { name: 'Cas',    value: `#${caseId}` },
    )
    .setTimestamp();

  await sendDM(target, dmEmbed);
  await checkWarnThresholds(guild, target, moderator);

  return infraction;
}

async function checkWarnThresholds(guild, target, moderator) {
  const config = await GuildConfig.findOne({ guildId: guild.id });
  if (!config?.moderation?.warnThresholds?.length) return;

  const warnCount = await Infraction.countDocuments({ guildId: guild.id, userId: target.id, type: 'warn', active: true });
  const threshold = config.moderation.warnThresholds.find(t => t.count === warnCount);
  if (!threshold) return;

  const reason = `Seuil automatique atteint (${warnCount} avertissements)`;
  const member = guild.members.cache.get(target.id);

  if (threshold.action === 'mute' && member) {
    await muteUser({ guild, target: member, moderator, reason, duration: threshold.duration });
  } else if (threshold.action === 'kick' && member) {
    await kickUser({ guild, target: member, moderator, reason });
  } else if (threshold.action === 'ban') {
    await banUser({ guild, target, moderator, reason, duration: threshold.duration });
  }
}

async function muteUser({ guild, target, moderator, reason, duration }) {
  const caseId    = await getNextCaseId(guild.id);
  const msVal     = duration || null;
  const expiresAt = msVal ? new Date(Date.now() + msVal) : null;

  const timeoutMs = Math.min(msVal || 604800000, 2419200000);
  await target.timeout(timeoutMs, reason);

  await Infraction.create({
    guildId: guild.id, userId: target.id, modId: moderator.id,
    type: 'mute', reason, duration: msVal, expiresAt, caseId,
  });

  await sendModLog(guild, { type: 'mute', userId: target.id, modId: moderator.id, reason, duration: msVal, caseId });

  const dmEmbed = new EmbedBuilder()
    .setColor(0xFF6B00)
    .setTitle(`🔇 Mute — ${guild.name}`)
    .addFields(
      { name: 'Raison', value: reason },
      { name: 'Durée',  value: formatDuration(msVal) },
    )
    .setTimestamp();
  await sendDM(target.user, dmEmbed);
}

async function kickUser({ guild, target, moderator, reason }) {
  const caseId = await getNextCaseId(guild.id);

  const dmEmbed = new EmbedBuilder()
    .setColor(0xFF3B3B)
    .setTitle(`👢 Expulsé — ${guild.name}`)
    .addFields({ name: 'Raison', value: reason })
    .setTimestamp();
  await sendDM(target.user, dmEmbed);

  await target.kick(reason);

  await Infraction.create({
    guildId: guild.id, userId: target.id, modId: moderator.id,
    type: 'kick', reason, caseId,
  });

  await sendModLog(guild, { type: 'kick', userId: target.id, modId: moderator.id, reason, caseId });
}

async function banUser({ guild, target, moderator, reason, duration, deleteMessages = 0 }) {
  const caseId    = await getNextCaseId(guild.id);
  const msVal     = duration || null;
  const expiresAt = msVal ? new Date(Date.now() + msVal) : null;

  const dmEmbed = new EmbedBuilder()
    .setColor(0xFF0000)
    .setTitle(`🔨 Banni — ${guild.name}`)
    .addFields(
      { name: 'Raison', value: reason },
      { name: 'Durée',  value: formatDuration(msVal) },
    )
    .setTimestamp();

  const user = target.user || target;
  await sendDM(user, dmEmbed);

  await guild.members.ban(user.id, { reason, deleteMessageSeconds: deleteMessages * 86400 });

  await Infraction.create({
    guildId: guild.id, userId: user.id, modId: moderator.id,
    type: 'ban', reason, duration: msVal, expiresAt, active: msVal ? true : false, caseId,
  });

  await sendModLog(guild, { type: 'ban', userId: user.id, modId: moderator.id, reason, duration: msVal, caseId });
}

module.exports = {
  parseDuration, formatDuration, warnUser, muteUser, kickUser, banUser, sendModLog,
};