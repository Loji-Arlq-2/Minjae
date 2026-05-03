const { createCanvas } = require('@napi-rs/canvas');
const { AttachmentBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { Captcha, GuildConfig } = require('../database/models');

function generateCode(length = 6) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

function generateCaptchaImage(code) {
  const width  = 280;
  const height = 90;
  const canvas = createCanvas(width, height);
  const ctx    = canvas.getContext('2d');

  // Fond blanc pur
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Quelques lignes de bruit légères
  for (let i = 0; i < 4; i++) {
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.15)';
    ctx.lineWidth   = 1;
    ctx.beginPath();
    ctx.moveTo(0, 20 + i * 18);
    ctx.lineTo(width, 15 + i * 20);
    ctx.stroke();
  }

  // Texte : chaque lettre bien espacée, droite, lisible
  ctx.font         = 'bold 44px Arial';
  ctx.fillStyle    = '#000000';
  ctx.textBaseline = 'middle';
  ctx.textAlign    = 'center';

  const startX   = 30;
  const spacing  = 40;
  const centerY  = height / 2;

  for (let i = 0; i < code.length; i++) {
    ctx.save();
    // Légère variation verticale pour ne pas être trop mécanique
    const offsetY = (Math.random() - 0.5) * 8;
    ctx.fillText(code[i], startX + i * spacing, centerY + offsetY);
    ctx.restore();
  }

  // Bordure simple
  ctx.strokeStyle = '#AAAAAA';
  ctx.lineWidth   = 2;
  ctx.strokeRect(1, 1, width - 2, height - 2);

  return canvas.toBuffer('image/png');
}

async function sendCaptcha(member, config) {
  const code   = generateCode();
  const buffer = generateCaptchaImage(code);
  const expire = new Date(Date.now() + (config.captcha.timeout || 300000));

  await Captcha.findOneAndUpdate(
    { guildId: member.guild.id, userId: member.id },
    { code, attempts: 0, verified: false, expiresAt: expire },
    { upsert: true }
  );

  const attachment = new AttachmentBuilder(buffer, { name: 'captcha.png' });

  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle('🔐 Vérification humaine')
    .setDescription([
      `Bienvenue sur **${member.guild.name}** !`,
      '',
      'Pour accéder au serveur, tape le code visible sur l\'image dans le salon de vérification.',
      '',
      `⏱️ Tu as **${Math.floor((config.captcha.timeout || 300000) / 60000)} minutes** pour répondre.`,
      `🔁 Maximum **${config.captcha.maxAttempts || 3} tentatives**.`,
    ].join('\n'))
    .setImage('attachment://captcha.png')
    .setFooter({ text: 'Les lettres sont insensibles à la casse' });

  try {
    await member.send({ embeds: [embed], files: [attachment] });
  } catch {
    const channel = member.guild.channels.cache.get(config.captcha.channelId);
    if (channel) {
      await channel.send({
        content: `<@${member.id}> → Ouvre tes DMs pour recevoir le captcha, ou tape ton code ici.`,
        embeds:  [embed],
        files:   [attachment],
      });
    }
  }
}

async function verifyCaptcha(member, inputCode, config) {
  const record = await Captcha.findOne({ guildId: member.guild.id, userId: member.id, verified: false });

  if (!record)                        return { success: false, reason: 'no_captcha' };
  if (record.expiresAt < new Date()) {
    await record.deleteOne();
    return { success: false, reason: 'expired' };
  }

  record.attempts += 1;
  const max = config.captcha.maxAttempts || 3;

  if (record.code.toUpperCase() !== inputCode.toUpperCase()) {
    if (record.attempts >= max) {
      await record.deleteOne();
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

  return { success: true };
}

module.exports = { sendCaptcha, verifyCaptcha, generateCaptchaImage };