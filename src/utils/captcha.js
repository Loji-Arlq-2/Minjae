const { createCanvas } = require('@napi-rs/canvas');
const { AttachmentBuilder, EmbedBuilder } = require('discord.js');
const { Captcha, GuildConfig } = require('../database/models');

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// POLICE PIXEL REDESSINÉE
// Grille 3x5 (col 0-2, row 0-4)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const SEGMENTS = {
  // A : toit pointu, jambes écartées
  'A': [[1,0],[0,1],[2,1],[0,2],[1,2],[2,2],[0,3],[2,3],[0,4],[2,4]],
  // B : côté gauche droit, deux bosses à droite
  'B': [[0,0],[1,0],[0,1],[2,1],[0,2],[1,2],[0,3],[2,3],[0,4],[1,4]],
  // C : ouvert à droite
  'C': [[1,0],[2,0],[0,1],[0,2],[0,3],[1,4],[2,4]],
  // D : côté gauche droit, courbe à droite
  'D': [[0,0],[1,0],[0,1],[2,1],[0,2],[2,2],[0,3],[2,3],[0,4],[1,4]],
  // E : trois barres horizontales
  'E': [[0,0],[1,0],[2,0],[0,1],[0,2],[1,2],[0,3],[0,4],[1,4],[2,4]],
  // F : comme E sans barre du bas
  'F': [[0,0],[1,0],[2,0],[0,1],[0,2],[1,2],[0,3],[0,4]],
  // G : C avec crochet intérieur
  'G': [[1,0],[2,0],[0,1],[0,2],[1,2],[2,2],[0,3],[2,3],[1,4],[2,4]],
  // H : deux colonnes reliées au milieu
  'H': [[0,0],[2,0],[0,1],[2,1],[0,2],[1,2],[2,2],[0,3],[2,3],[0,4],[2,4]],
  // I : colonne centrale
  'I': [[0,0],[1,0],[2,0],[1,1],[1,2],[1,3],[0,4],[1,4],[2,4]],
  // J : crochet en bas à gauche
  'J': [[1,0],[2,0],[2,1],[2,2],[0,3],[2,3],[1,4]],
  // K : jambe gauche + deux diagonales
  'K': [[0,0],[2,0],[0,1],[1,1],[0,2],[0,3],[1,3],[0,4],[2,4]],
  // L : jambe gauche + pied
  'L': [[0,0],[0,1],[0,2],[0,3],[0,4],[1,4],[2,4]],
  // M : V inversé au sommet
  'M': [[0,0],[2,0],[0,1],[1,1],[2,1],[0,2],[2,2],[0,3],[2,3],[0,4],[2,4]],
  // N : diagonale de gauche à droite
  'N': [[0,0],[2,0],[0,1],[1,1],[2,1],[0,2],[2,2],[0,3],[2,3],[0,4],[2,4]],
  // P : boucle en haut, jambe en bas
  'P': [[0,0],[1,0],[0,1],[2,1],[0,2],[1,2],[0,3],[0,4]],
  // Q : O avec queue en bas à droite
  'Q': [[1,0],[0,1],[2,1],[0,2],[2,2],[0,3],[1,3],[2,3],[1,4],[2,4]],
  // R : P avec jambe diagonale
  'R': [[0,0],[1,0],[0,1],[2,1],[0,2],[1,2],[0,3],[2,3],[0,4],[2,4]],
  // S : serpent
  'S': [[1,0],[2,0],[0,1],[0,2],[1,2],[2,3],[0,4],[1,4]],
  // T : barre du haut + colonne centrale
  'T': [[0,0],[1,0],[2,0],[1,1],[1,2],[1,3],[1,4]],
  // U : deux colonnes + pied arrondi
  'U': [[0,0],[2,0],[0,1],[2,1],[0,2],[2,2],[0,3],[2,3],[1,4]],
  // V : deux jambes qui convergent
  'V': [[0,0],[2,0],[0,1],[2,1],[0,2],[2,2],[1,3],[1,4]],
  // W : M inversé
  'W': [[0,0],[2,0],[0,1],[2,1],[0,2],[1,2],[2,2],[0,3],[2,3],[0,4],[2,4]],
  // X : deux diagonales
  'X': [[0,0],[2,0],[1,1],[1,2],[1,3],[0,4],[2,4]],
  // Y : V en haut + tige en bas
  'Y': [[0,0],[2,0],[1,1],[1,2],[1,3],[1,4]],
  // Z : barre haut + diagonale + barre bas
  'Z': [[0,0],[1,0],[2,0],[2,1],[1,2],[0,3],[0,4],[1,4],[2,4]],
};

function drawChar(ctx, char, x, y, size, color) {
  const segs = SEGMENTS[char];
  if (!segs) return;
  ctx.fillStyle = color;
  for (const [col, row] of segs) {
    ctx.fillRect(x + col * (size + 1), y + row * (size + 2), size, size);
  }
}

function generateCode(length = 6) {
  // Exclure les lettres trop similaires
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  return Array.from({ length }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

function generateCaptchaImage(code) {
  const pixSize = 5;   // taille d'un pixel
  const charW   = 3 * (pixSize + 1) + 12; // largeur d'un caractère
  const charH   = 4 * (pixSize + 2) + pixSize; // hauteur d'un caractère
  const padding = 14;
  const width   = padding * 2 + code.length * charW;
  const height  = charH + padding * 2;

  const canvas = createCanvas(width, height);
  const ctx    = canvas.getContext('2d');

  // Fond blanc
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Dessiner chaque caractère
  for (let i = 0; i < code.length; i++) {
    drawChar(ctx, code[i], padding + i * charW, padding, pixSize, '#111111');
  }

  // 2 lignes de barrage légères
  for (let i = 0; i < 2; i++) {
    ctx.strokeStyle = 'rgba(0,0,0,0.2)';
    ctx.lineWidth   = 1;
    ctx.beginPath();
    ctx.moveTo(0, padding + Math.random() * charH);
    ctx.lineTo(width, padding + Math.random() * charH);
    ctx.stroke();
  }

  // Bordure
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

  await Captcha.findOneAndUpdate(
    { guildId: member.guild.id, userId: member.id },
    { code, attempts: 0, verified: false, expiresAt: expire, messageId, channelId: config.captcha.channelId },
    { upsert: true }
  );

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