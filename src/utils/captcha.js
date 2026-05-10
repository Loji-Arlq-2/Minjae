const { createCanvas } = require('@napi-rs/canvas');
const { AttachmentBuilder, EmbedBuilder } = require('discord.js');
const { Captcha, GuildConfig } = require('../database/models');

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// POLICE PIXEL 10x14
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const SEGMENTS = {
  'A': [
    [3,0],[4,0],[5,0],[6,0],
    [2,1],[7,1],
    [1,2],[8,2],
    [1,3],[8,3],
    [0,4],[9,4],
    [0,5],[9,5],
    [0,6],[1,6],[2,6],[3,6],[4,6],[5,6],[6,6],[7,6],[8,6],[9,6],
    [0,7],[9,7],
    [0,8],[9,8],
    [0,9],[9,9],
    [0,10],[9,10],
    [0,11],[9,11],
    [0,12],[9,12],
    [0,13],[9,13],
  ],
  'B': [
    [0,0],[1,0],[2,0],[3,0],[4,0],[5,0],[6,0],
    [0,1],[7,1],
    [0,2],[8,2],
    [0,3],[8,3],
    [0,4],[7,4],
    [0,5],[1,5],[2,5],[3,5],[4,5],[5,5],[6,5],
    [0,6],[7,6],
    [0,7],[8,7],
    [0,8],[8,8],
    [0,9],[8,9],
    [0,10],[8,10],
    [0,11],[8,11],
    [0,12],[7,12],
    [0,13],[1,13],[2,13],[3,13],[4,13],[5,13],[6,13],
  ],
  'C': [
    [2,0],[3,0],[4,0],[5,0],[6,0],[7,0],[8,0],
    [1,1],[9,1],
    [0,2],[9,2],
    [0,3],
    [0,4],
    [0,5],
    [0,6],
    [0,7],
    [0,8],
    [0,9],
    [0,10],
    [0,11],[9,11],
    [1,12],[9,12],
    [2,13],[3,13],[4,13],[5,13],[6,13],[7,13],[8,13],
  ],
  'D': [
    [0,0],[1,0],[2,0],[3,0],[4,0],[5,0],[6,0],
    [0,1],[7,1],
    [0,2],[8,2],
    [0,3],[9,3],
    [0,4],[9,4],
    [0,5],[9,5],
    [0,6],[9,6],
    [0,7],[9,7],
    [0,8],[9,8],
    [0,9],[9,9],
    [0,10],[9,10],
    [0,11],[8,11],
    [0,12],[7,12],
    [0,13],[1,13],[2,13],[3,13],[4,13],[5,13],[6,13],
  ],
  'E': [
    [0,0],[1,0],[2,0],[3,0],[4,0],[5,0],[6,0],[7,0],[8,0],[9,0],
    [0,1],
    [0,2],
    [0,3],
    [0,4],
    [0,5],
    [0,6],[1,6],[2,6],[3,6],[4,6],[5,6],[6,6],[7,6],
    [0,7],
    [0,8],
    [0,9],
    [0,10],
    [0,11],
    [0,12],
    [0,13],[1,13],[2,13],[3,13],[4,13],[5,13],[6,13],[7,13],[8,13],[9,13],
  ],
  'F': [
    [0,0],[1,0],[2,0],[3,0],[4,0],[5,0],[6,0],[7,0],[8,0],[9,0],
    [0,1],
    [0,2],
    [0,3],
    [0,4],
    [0,5],
    [0,6],[1,6],[2,6],[3,6],[4,6],[5,6],[6,6],[7,6],
    [0,7],
    [0,8],
    [0,9],
    [0,10],
    [0,11],
    [0,12],
    [0,13],
  ],
  'G': [
    [2,0],[3,0],[4,0],[5,0],[6,0],[7,0],[8,0],
    [1,1],[9,1],
    [0,2],
    [0,3],
    [0,4],
    [0,5],
    [0,6],[5,6],[6,6],[7,6],[8,6],[9,6],
    [0,7],[9,7],
    [0,8],[9,8],
    [0,9],[9,9],
    [0,10],[9,10],
    [0,11],[9,11],
    [1,12],[9,12],
    [2,13],[3,13],[4,13],[5,13],[6,13],[7,13],[8,13],
  ],
  'H': [
    [0,0],[9,0],
    [0,1],[9,1],
    [0,2],[9,2],
    [0,3],[9,3],
    [0,4],[9,4],
    [0,5],[9,5],
    [0,6],[1,6],[2,6],[3,6],[4,6],[5,6],[6,6],[7,6],[8,6],[9,6],
    [0,7],[9,7],
    [0,8],[9,8],
    [0,9],[9,9],
    [0,10],[9,10],
    [0,11],[9,11],
    [0,12],[9,12],
    [0,13],[9,13],
  ],
  'I': [
    [0,0],[1,0],[2,0],[3,0],[4,0],[5,0],[6,0],[7,0],[8,0],[9,0],
    [4,1],[5,1],
    [4,2],[5,2],
    [4,3],[5,3],
    [4,4],[5,4],
    [4,5],[5,5],
    [4,6],[5,6],
    [4,7],[5,7],
    [4,8],[5,8],
    [4,9],[5,9],
    [4,10],[5,10],
    [4,11],[5,11],
    [4,12],[5,12],
    [0,13],[1,13],[2,13],[3,13],[4,13],[5,13],[6,13],[7,13],[8,13],[9,13],
  ],
  'J': [
    [5,0],[6,0],[7,0],[8,0],[9,0],
    [7,1],
    [7,2],
    [7,3],
    [7,4],
    [7,5],
    [7,6],
    [7,7],
    [7,8],
    [7,9],
    [0,10],[7,10],
    [0,11],[7,11],
    [1,12],[6,12],
    [2,13],[3,13],[4,13],[5,13],
  ],
  'K': [
    [0,0],[8,0],[9,0],
    [0,1],[7,1],
    [0,2],[6,2],
    [0,3],[5,3],
    [0,4],[4,4],
    [0,5],[3,5],
    [0,6],[1,6],[2,6],[3,6],
    [0,7],[3,7],
    [0,8],[4,8],
    [0,9],[5,9],
    [0,10],[6,10],
    [0,11],[7,11],
    [0,12],[8,12],
    [0,13],[9,13],
  ],
  'L': [
    [0,0],
    [0,1],
    [0,2],
    [0,3],
    [0,4],
    [0,5],
    [0,6],
    [0,7],
    [0,8],
    [0,9],
    [0,10],
    [0,11],
    [0,12],
    [0,13],[1,13],[2,13],[3,13],[4,13],[5,13],[6,13],[7,13],[8,13],[9,13],
  ],
  'M': [
    [0,0],[9,0],
    [0,1],[1,1],[8,1],[9,1],
    [0,2],[2,2],[7,2],[9,2],
    [0,3],[3,3],[6,3],[9,3],
    [0,4],[4,4],[5,4],[9,4],
    [0,5],[9,5],
    [0,6],[9,6],
    [0,7],[9,7],
    [0,8],[9,8],
    [0,9],[9,9],
    [0,10],[9,10],
    [0,11],[9,11],
    [0,12],[9,12],
    [0,13],[9,13],
  ],
  'N': [
    [0,0],[9,0],
    [0,1],[1,1],[9,1],
    [0,2],[2,2],[9,2],
    [0,3],[3,3],[9,3],
    [0,4],[4,4],[9,4],
    [0,5],[5,5],[9,5],
    [0,6],[6,6],[9,6],
    [0,7],[7,7],[9,7],
    [0,8],[8,8],[9,8],
    [0,9],[9,9],
    [0,10],[9,10],
    [0,11],[9,11],
    [0,12],[9,12],
    [0,13],[9,13],
  ],
  'P': [
    [0,0],[1,0],[2,0],[3,0],[4,0],[5,0],[6,0],[7,0],
    [0,1],[8,1],
    [0,2],[9,2],
    [0,3],[9,3],
    [0,4],[9,4],
    [0,5],[8,5],
    [0,6],[1,6],[2,6],[3,6],[4,6],[5,6],[6,6],[7,6],
    [0,7],
    [0,8],
    [0,9],
    [0,10],
    [0,11],
    [0,12],
    [0,13],
  ],
  'Q': [
    [2,0],[3,0],[4,0],[5,0],[6,0],[7,0],
    [1,1],[8,1],
    [0,2],[9,2],
    [0,3],[9,3],
    [0,4],[9,4],
    [0,5],[9,5],
    [0,6],[9,6],
    [0,7],[9,7],
    [0,8],[9,8],
    [0,9],[5,9],[9,9],
    [0,10],[6,10],[9,10],
    [1,11],[7,11],[9,11],
    [2,12],[8,12],
    [3,13],[4,13],[5,13],[6,13],[7,13],[8,13],[9,13],
  ],
  'R': [
    [0,0],[1,0],[2,0],[3,0],[4,0],[5,0],[6,0],[7,0],
    [0,1],[8,1],
    [0,2],[9,2],
    [0,3],[9,3],
    [0,4],[9,4],
    [0,5],[8,5],
    [0,6],[1,6],[2,6],[3,6],[4,6],[5,6],[6,6],[7,6],
    [0,7],[4,7],
    [0,8],[5,8],
    [0,9],[6,9],
    [0,10],[7,10],
    [0,11],[8,11],
    [0,12],[9,12],
    [0,13],[9,13],
  ],
  'S': [
    [1,0],[2,0],[3,0],[4,0],[5,0],[6,0],[7,0],[8,0],[9,0],
    [0,1],
    [0,2],
    [0,3],
    [0,4],
    [1,5],[2,5],[3,5],[4,5],[5,5],[6,5],[7,5],[8,5],
    [9,6],
    [9,7],
    [9,8],
    [9,9],
    [9,10],
    [9,11],
    [0,12],[9,12],
    [1,13],[2,13],[3,13],[4,13],[5,13],[6,13],[7,13],[8,13],
  ],
  'T': [
    [0,0],[1,0],[2,0],[3,0],[4,0],[5,0],[6,0],[7,0],[8,0],[9,0],
    [4,1],[5,1],
    [4,2],[5,2],
    [4,3],[5,3],
    [4,4],[5,4],
    [4,5],[5,5],
    [4,6],[5,6],
    [4,7],[5,7],
    [4,8],[5,8],
    [4,9],[5,9],
    [4,10],[5,10],
    [4,11],[5,11],
    [4,12],[5,12],
    [4,13],[5,13],
  ],
  'U': [
    [0,0],[9,0],
    [0,1],[9,1],
    [0,2],[9,2],
    [0,3],[9,3],
    [0,4],[9,4],
    [0,5],[9,5],
    [0,6],[9,6],
    [0,7],[9,7],
    [0,8],[9,8],
    [0,9],[9,9],
    [0,10],[9,10],
    [1,11],[8,11],
    [2,12],[7,12],
    [3,13],[4,13],[5,13],[6,13],
  ],
  'V': [
    [0,0],[9,0],
    [0,1],[9,1],
    [0,2],[9,2],
    [1,3],[8,3],
    [1,4],[8,4],
    [2,5],[7,5],
    [2,6],[7,6],
    [3,7],[6,7],
    [3,8],[6,8],
    [4,9],[5,9],
    [4,10],[5,10],
    [4,11],[5,11],
    [4,12],[5,12],
    [4,13],[5,13],
  ],
  'W': [
    [0,0],[9,0],
    [0,1],[9,1],
    [0,2],[9,2],
    [0,3],[9,3],
    [0,4],[9,4],
    [0,5],[4,5],[5,5],[9,5],
    [0,6],[4,6],[5,6],[9,6],
    [0,7],[4,7],[5,7],[9,7],
    [1,8],[4,8],[5,8],[8,8],
    [1,9],[4,9],[5,9],[8,9],
    [2,10],[3,10],[6,10],[7,10],
    [2,11],[3,11],[6,11],[7,11],
    [2,12],[7,12],
    [3,13],[6,13],
  ],
  'X': [
    [0,0],[9,0],
    [1,1],[8,1],
    [2,2],[7,2],
    [3,3],[6,3],
    [4,4],[5,4],
    [4,5],[5,5],
    [4,6],[5,6],
    [4,7],[5,7],
    [4,8],[5,8],
    [3,9],[6,9],
    [2,10],[7,10],
    [1,11],[8,11],
    [0,12],[9,12],
    [0,13],[9,13],
  ],
  'Y': [
    [0,0],[9,0],
    [1,1],[8,1],
    [2,2],[7,2],
    [3,3],[6,3],
    [4,4],[5,4],
    [4,5],[5,5],
    [4,6],[5,6],
    [4,7],[5,7],
    [4,8],[5,8],
    [4,9],[5,9],
    [4,10],[5,10],
    [4,11],[5,11],
    [4,12],[5,12],
    [4,13],[5,13],
  ],
  'Z': [
    [0,0],[1,0],[2,0],[3,0],[4,0],[5,0],[6,0],[7,0],[8,0],[9,0],
    [8,1],
    [7,2],
    [6,3],
    [5,4],
    [4,5],
    [3,6],
    [3,7],
    [4,8],
    [5,9],
    [4,10],
    [3,11],
    [2,12],[1,12],
    [0,13],[1,13],[2,13],[3,13],[4,13],[5,13],[6,13],[7,13],[8,13],[9,13],
  ],
};

function drawChar(ctx, char, x, y, pixSize, color) {
  const segs = SEGMENTS[char];
  if (!segs) return;
  ctx.fillStyle = color;
  for (const [col, row] of segs) {
    ctx.fillRect(x + col * (pixSize + 1), y + row * (pixSize + 1), pixSize, pixSize);
  }
}

function generateCode(length = 6) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  return Array.from({ length }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

function generateCaptchaImage(code) {
  const pixSize = 3;
  const charW   = 10 * (pixSize + 1) + 8;
  const charH   = 14 * (pixSize + 1);
  const padding = 14;
  const width   = padding * 2 + code.length * charW;
  const height  = charH + padding * 2;

  const canvas = createCanvas(width, height);
  const ctx    = canvas.getContext('2d');

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  for (let i = 0; i < code.length; i++) {
    drawChar(ctx, code[i], padding + i * charW, padding, pixSize, '#111111');
  }

  for (let i = 0; i < 2; i++) {
    ctx.strokeStyle = 'rgba(0,0,0,0.2)';
    ctx.lineWidth   = 1;
    ctx.beginPath();
    ctx.moveTo(0, padding + Math.random() * charH);
    ctx.lineTo(width, padding + Math.random() * charH);
    ctx.stroke();
  }

  ctx.strokeStyle = '#CCCCCC';
  ctx.lineWidth   = 1;
  ctx.strokeRect(1, 1, width - 2, height - 2);

  return canvas.toBuffer('image/png');
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SUPPRIMER LE MESSAGE CAPTCHA
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
async function deleteCaptchaMessage(guild, record) {
  if (!record?.channelId || !record?.messageId) return;
  try {
    const channel = guild.channels.cache.get(record.channelId);
    if (!channel) return;
    const msg = await channel.messages.fetch(record.messageId).catch(() => null);
    if (msg) await msg.delete().catch(() => {});
  } catch {}
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// ENVOYER LE CAPTCHA
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
async function sendCaptcha(member, config) {
  const code   = generateCode();
  const expire = new Date(Date.now() + (config.captcha.timeout || 300000));

  // Sauvegarder en BDD EN PREMIER
  await Captcha.findOneAndUpdate(
    { guildId: member.guild.id, userId: member.id },
    { code, attempts: 0, verified: false, expiresAt: expire, messageId: null, channelId: config.captcha.channelId },
    { upsert: true }
  );

  // Générer l'image ensuite
  const buffer     = generateCaptchaImage(code);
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
      '',
      'ℹ️ Le code contient **uniquement des lettres**, pas de chiffres.',
    ].join('\n'))
    .setImage('attachment://captcha.png')
    .setFooter({ text: 'Les lettres sont insensibles à la casse' });

  const channel = member.guild.channels.cache.get(config.captcha.channelId);

  if (channel) {
    const msg = await channel.send({
      content: `<@${member.id}>`,
      embeds:  [embed],
      files:   [attachment],
    }).catch(() => null);

    // Mettre à jour le messageId après envoi
    if (msg) {
      await Captcha.findOneAndUpdate(
        { guildId: member.guild.id, userId: member.id },
        { messageId: msg.id }
      );
    }
  }

  // Kick automatique après timeout
  setTimeout(async () => {
    const record = await Captcha.findOne({ guildId: member.guild.id, userId: member.id, verified: false });
    if (!record) return;
    await deleteCaptchaMessage(member.guild, record);
    await record.deleteOne();
    const m = await member.guild.members.fetch(member.id).catch(() => null);
    if (m) {
      await m.kick('Captcha non réalisé dans le temps imparti').catch(() => {});
      await logCaptcha(member.guild, member, 'timeout', config);
    }
  }, config.captcha.timeout || 300000);
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// VÉRIFIER LE CAPTCHA
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
async function verifyCaptcha(member, inputCode, config) {
  const record = await Captcha.findOne({ guildId: member.guild.id, userId: member.id, verified: false });
  if (!record) return { success: false, reason: 'no_captcha' };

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

  // Succès
  await deleteCaptchaMessage(member.guild, record);
  record.verified = true;
  await record.save();

  if (config.captcha.verifiedRole)   await member.roles.add(config.captcha.verifiedRole).catch(() => {});
  if (config.captcha.unverifiedRole) await member.roles.remove(config.captcha.unverifiedRole).catch(() => {});

  await logCaptcha(member.guild, member, 'success', config);
  return { success: true };
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// LOGS CAPTCHA
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
async function logCaptcha(guild, member, type, config) {
  const logConfig = await GuildConfig.findOne({ guildId: guild.id });
  if (!logConfig?.logs?.captcha && !logConfig?.logs?.global) return;

  const colors = { success: 0x57F287, failed: 0xFF6B6B, expired: 0xFFA500, timeout: 0xFF0000 };
  const titles = {
    success: '✅ Captcha réussi',
    failed:  '❌ Captcha échoué',
    expired: '⏱️ Captcha expiré',
    timeout: '⏰ Captcha — Temps écoulé',
  };
  const descriptions = {
    success: `<@${member.id}> a réussi la vérification et a accès au serveur.`,
    failed:  `<@${member.id}> a échoué après ${config?.captcha?.maxAttempts || 3} tentatives.${config?.captcha?.kickOnFail ? ' Expulsé.' : ''}`,
    expired: `<@${member.id}> n'a pas répondu à temps.`,
    timeout: `<@${member.id}> n'a pas réalisé le captcha dans le temps imparti et a été expulsé.`,
  };

  const embed = new EmbedBuilder()
    .setColor(colors[type])
    .setTitle(titles[type])
    .setDescription(descriptions[type])
    .setThumbnail(member.user?.displayAvatarURL() || null)
    .addFields(
      { name: '👤 Membre', value: `<@${member.id}> (\`${member.user?.tag || member.id}\`)`, inline: true },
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