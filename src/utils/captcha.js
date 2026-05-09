const { createCanvas } = require('@napi-rs/canvas');
const { AttachmentBuilder, EmbedBuilder } = require('discord.js');
const { Captcha, GuildConfig } = require('../database/models');

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SEGMENTS pour affichage style LCD
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const SEGMENTS = {
  'A': [[1,0],[2,0],[0,1],[3,1],[0,2],[1,2],[2,2],[3,2],[0,3],[3,3],[0,4],[3,4]],
  'B': [[0,0],[1,0],[2,0],[0,1],[3,1],[0,2],[1,2],[2,2],[0,3],[3,3],[0,4],[1,4],[2,4]],
  'C': [[1,0],[2,0],[3,0],[0,1],[0,2],[0,3],[1,4],[2,4],[3,4]],
  'D': [[0,0],[1,0],[2,0],[0,1],[3,1],[0,2],[3,2],[0,3],[3,3],[0,4],[1,4],[2,4]],
  'E': [[0,0],[1,0],[2,0],[3,0],[0,1],[0,2],[1,2],[2,2],[0,3],[0,4],[1,4],[2,4],[3,4]],
  'F': [[0,0],[1,0],[2,0],[3,0],[0,1],[0,2],[1,2],[2,2],[0,3],[0,4]],
  'G': [[1,0],[2,0],[3,0],[0,1],[0,2],[2,2],[3,2],[0,3],[3,3],[1,4],[2,4],[3,4]],
  'H': [[0,0],[3,0],[0,1],[3,1],[0,2],[1,2],[2,2],[3,2],[0,3],[3,3],[0,4],[3,4]],
  'I': [[0,0],[1,0],[2,0],[1,1],[1,2],[1,3],[0,4],[1,4],[2,4]],
  'J': [[1,0],[2,0],[3,0],[2,1],[2,2],[0,3],[2,3],[0,4],[1,4],[2,4]],
  'K': [[0,0],[3,0],[0,1],[2,1],[0,2],[1,2],[0,3],[2,3],[0,4],[3,4]],
  'L': [[0,0],[0,1],[0,2],[0,3],[0,4],[1,4],[2,4],[3,4]],
  'M': [[0,0],[1,0],[2,0],[3,0],[0,1],[2,1],[0,2],[2,2],[0,3],[3,3],[0,4],[3,4]],
  'N': [[0,0],[3,0],[0,1],[1,1],[3,1],[0,2],[2,2],[3,2],[0,3],[3,3],[0,4],[3,4]],
  'P': [[0,0],[1,0],[2,0],[0,1],[3,1],[0,2],[1,2],[2,2],[0,3],[0,4]],
  'Q': [[1,0],[2,0],[0,1],[3,1],[0,2],[3,2],[0,3],[2,3],[3,3],[1,4],[2,4],[3,4]],
  'R': [[0,0],[1,0],[2,0],[0,1],[3,1],[0,2],[1,2],[2,2],[0,3],[2,3],[0,4],[3,4]],
  'S': [[1,0],[2,0],[3,0],[0,1],[0,2],[1,2],[2,2],[3,3],[0,4],[1,4],[2,4]],
  'T': [[0,0],[1,0],[2,0],[3,0],[1,1],[1,2],[1,3],[1,4]],
  'U': [[0,0],[3,0],[0,1],[3,1],[0,2],[3,2],[0,3],[3,3],[1,4],[2,4]],
  'V': [[0,0],[3,0],[0,1],[3,1],[0,2],[3,2],[1,3],[2,3],[1,4],[2,4]],
  'W': [[0,0],[3,0],[0,1],[3,1],[0,2],[2,2],[3,2],[0,3],[1,3],[3,3],[0,4],[3,4]],
  'X': [[0,0],[3,0],[1,1],[2,1],[1,2],[2,2],[1,3],[2,3],[0,4],[3,4]],
  'Y': [[0,0],[3,0],[1,1],[2,1],[1,2],[2,2],[1,3],[1,4]],
  'Z': [[0,0],[1,0],[2,0],[3,0],[3,1],[2,2],[1,3],[0,4],[1,4],[2,4],[3,4]],
  '2': [[0,0],[1,0],[2,0],[3,1],[1,2],[2,2],[0,3],[0,4],[1,4],[2,4],[3,4]],
  '3': [[0,0],[1,0],[2,0],[3,1],[1,2],[2,2],[3,3],[0,4],[1,4],[2,4]],
  '4': [[0,0],[3,0],[0,1],[3,1],[0,2],[1,2],[2,2],[3,2],[3,3],[3,4]],
  '5': [[0,0],[1,0],[2,0],[3,0],[0,1],[0,2],[1,2],[2,2],[3,3],[0,4],[1,4],[2,4]],
  '6': [[1,0],[2,0],[3,0],[0,1],[0,2],[1,2],[2,2],[0,3],[3,3],[1,4],[2,4]],
  '7': [[0,0],[1,0],[2,0],[3,0],[3,1],[2,2],[1,3],[1,4]],
  '8': [[1,0],[2,0],[0,1],[3,1],[1,2],[2,2],[0,3],[3,3],[1,4],[2,4]],
  '9': [[1,0],[2,0],[0,1],[3,1],[1,2],[2,2],[3,2],[3,3],[1,4],[2,4]],
};

function drawChar(ctx, char, x, y, size, color) {
  const segs = SEGMENTS[char];
  if (!segs) return;
  ctx.fillStyle = color;
  for (const [col, row] of segs) {
    ctx.fillRect(x + col * size, y + row * size, size - 1, size - 1);
  }
}

function generateCode(length = 6) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  return Array.from({ length }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

function generateCaptchaImage(code) {
  const segSize  = 6;
  const charW    = 4 * segSize + 10;
  const padding  = 15;
  const width    = padding * 2 + code.length * charW;
  const height   = 5 * segSize + padding * 2;

  const canvas = createCanvas(width, height);
  const ctx    = canvas.getContext('2d');

  // Fond blanc
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Dessiner chaque caractère
  for (let i = 0; i < code.length; i++) {
    const x = padding + i * charW;
    const y = padding;
    drawChar(ctx, code[i], x, y, segSize, '#000000');
  }

  // Lignes de barrage
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth   = 1;
    ctx.beginPath();
    ctx.moveTo(0, padding + Math.random() * (height - padding * 2));
    ctx.lineTo(width, padding + Math.random() * (height - padding * 2));
    ctx.stroke();
  }

  // Bordure
  ctx.strokeStyle = '#AAAAAA';
  ctx.lineWidth   = 1.5;
  ctx.strokeRect(1, 1, width - 2, height - 2);

  return canvas.toBuffer('image/png');
}

async function sendCaptcha(member, config) {
  const code   = generateCode();
  const buffer = generateCaptchaImage(code);
  const expire = new Date(Date.now() + (config.captcha.timeout || 300000));

  const attachment = new AttachmentBuilder(buffer, { name: 'captcha.png' });

  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle('🔐 Vérification humaine')
    .setDescription([
      `Bienvenue <@${member.id}> sur **${member.guild.name}** !`,
      '',
      'Pour accéder au serveur, tape le code visible sur l\'image ci-dessus.',
      '',
      `⏱️ Tu as **${Math.floor((config.captcha.timeout || 300000) / 60000)} minutes** pour répondre.`,
      `🔁 Maximum **${config.captcha.maxAttempts || 3} tentatives**.`,
      '',
      '⚠️ Tape **uniquement** le code, rien d\'autre.',
    ].join('\n'))
    .setImage('attachment://captcha.png')
    .setFooter({ text: 'Les lettres sont insensibles à la casse' });

  const channel = member.guild.channels.cache.get(config.captcha.channelId);
  let messageId = null;

  if (channel) {
    const msg = await channel.send({
      content: `<@${member.id}>`,
      embeds:  [embed],
      files:   [attachment],
    }).catch(() => null);
    messageId = msg?.id || null;
  }

  // Sauvegarder en BDD avec l'ID du message
  await Captcha.findOneAndUpdate(
    { guildId: member.guild.id, userId: member.id },
    { code, attempts: 0, verified: false, expiresAt: expire, messageId, channelId: config.captcha.channelId },
    { upsert: true }
  );

  // Programmer le kick automatique si timeout dépassé
  if (config.captcha.timeout) {
    setTimeout(async () => {
      const record = await Captcha.findOne({ guildId: member.guild.id, userId: member.id, verified: false });
      if (!record) return;

      // Supprimer le message
      await deleteCaptchaMessage(member.guild, record);

      // Kick le membre
      const m = await member.guild.members.fetch(member.id).catch(() => null);
      if (m) {
        await m.kick('Captcha non réalisé dans le temps imparti').catch(() => {});
        await logCaptcha(member.guild, member, 'timeout', config);
      }

      await record.deleteOne();
    }, config.captcha.timeout || 300000);
  }
}

async function deleteCaptchaMessage(guild, record) {
  if (!record?.channelId || !record?.messageId) return;
  try {
    const channel = guild.channels.cache.get(record.channelId);
    if (!channel) return;
    const msg = await channel.messages.fetch(record.messageId).catch(() => null);
    if (msg) await msg.delete().catch(() => {});
  } catch {}
}

async function verifyCaptcha(member, inputCode, config) {
  const record = await Captcha.findOne({ guildId: member.guild.id, userId: member.id, verified: false });

  if (!record)                        return { success: false, reason: 'no_captcha' };
  if (record.expiresAt < new Date()) {
    await deleteCaptchaMessage(member.guild, record);
    await record.deleteOne();
    return { success: false, reason: 'expired' };
  }

  record.attempts += 1;
  const max = config.captcha.maxAttempts || 3;

  if (record.code.toUpperCase() !== inputCode.toUpperCase()) {
    if (record.attempts >= max) {
      await deleteCaptchaMessage(member.guild, record);
      await record.deleteOne();
      await logCaptcha(member.guild, member, 'failed', config);
      if (config.captcha.kickOnFail) await member.kick('Échec du captcha').catch(() => {});
      return { success: false, reason: 'max_attempts' };
    }
    await record.save();
    return { success: false, reason: 'wrong_code', remaining: max - record.attempts };
  }

  record.verified = true;
  await record.save();

  const unverifiedRole = config.captcha.unverifiedRole;
  const verifiedRole   = config.captcha.verifiedRole;

  if (verifiedRole)   await member.roles.add(verifiedRole).catch(() => {});
  if (unverifiedRole) await member.roles.remove(unverifiedRole).catch(() => {});

  await logCaptcha(member.guild, member, 'success', config);
  return { success: true };
}

async function logCaptcha(guild, member, type, config) {
  const { GuildConfig } = require('../database/models');
  const logConfig = await GuildConfig.findOne({ guildId: guild.id });
  if (!logConfig?.logs?.captcha && !logConfig?.logs?.global) return;

  const colors  = { success: 0x57F287, failed: 0xFF6B6B, expired: 0xFFA500, timeout: 0xFF0000 };
  const titles  = {
    success: '✅ Captcha réussi',
    failed:  '❌ Captcha échoué',
    expired: '⏱️ Captcha expiré',
    timeout: '⏰ Captcha — Temps écoulé',
  };
  const descriptions = {
    success: `<@${member.id}> a réussi la vérification et a accès au serveur.`,
    failed:  `<@${member.id}> a échoué la vérification après ${config.captcha.maxAttempts || 3} tentatives.${config.captcha.kickOnFail ? ' Il a été expulsé.' : ''}`,
    expired: `<@${member.id}> n'a pas répondu au captcha à temps.`,
    timeout: `<@${member.id}> n'a pas réalisé le captcha dans le temps imparti et a été expulsé.`,
  };

  const { EmbedBuilder } = require('discord.js');
  const embed = new EmbedBuilder()
    .setColor(colors[type])
    .setTitle(titles[type])
    .setDescription(descriptions[type])
    .setThumbnail(member.user.displayAvatarURL())
    .addFields(
      { name: '👤 Membre', value: `<@${member.id}> (\`${member.user.tag}\`)`, inline: true },
      { name: '🆔 ID',     value: member.id, inline: true },
    )
    .setFooter({ text: `ID: ${member.id}` })
    .setTimestamp();

  const sent = new Set();

  if (logConfig.logs.captcha) {
    const ch = guild.channels.cache.get(logConfig.logs.captcha);
    if (ch) { await ch.send({ embeds: [embed] }).catch(() => {}); sent.add(logConfig.logs.captcha); }
  }

  if (logConfig.logs.global && !sent.has(logConfig.logs.global)) {
    const ch = guild.channels.cache.get(logConfig.logs.global);
    if (ch) await ch.send({ embeds: [embed] }).catch(() => {});
  }
}

module.exports = { sendCaptcha, verifyCaptcha, generateCaptchaImage, deleteCaptchaMessage };