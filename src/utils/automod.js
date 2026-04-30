const { EmbedBuilder } = require('discord.js');
const { GuildConfig } = require('../database/models');
const { warnUser, muteUser, kickUser, banUser } = require('./moderation');

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// ÉTAT EN MÉMOIRE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const spamData = new Map(); // userId:guildId → { messages: [], mentions: [], links: [], etc. }

function getUserData(guildId, userId) {
  const key = `${guildId}:${userId}`;
  if (!spamData.has(key)) {
    spamData.set(key, {
      messages:   [],
      mentions:   [],
      links:      [],
      embeds:     [],
      duplicates: [],
      caps:       [],
      emojis:     [],
    });
  }
  return spamData.get(key);
}

function cleanOldEntries(arr, timeWindow) {
  const now = Date.now();
  return arr.filter(t => now - t < timeWindow);
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// APPLIQUER LA SANCTION
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
async function applySanction(message, sanction, reason) {
  const { guild, member, channel } = message;
  const bot = guild.members.me;

  // Supprimer le message
  await message.delete().catch(() => {});

  // Envoyer un avertissement dans le salon
  const notify = await channel.send({
    embeds: [
      new EmbedBuilder()
        .setColor(sanction === 'warn' ? 0xFFA500 : sanction === 'mute' ? 0xFF6B00 : sanction === 'kick' ? 0xFF3B3B : 0xFF0000)
        .setDescription(`🛡️ <@${member.id}> **Auto-mod** : ${reason}`)
        .setTimestamp()
    ]
  }).catch(() => {});

  if (notify) setTimeout(() => notify.delete().catch(() => {}), 5000);

  const fakemod = { id: bot.id, tag: 'Auto-Mod' };

  if (sanction === 'warn') {
    await warnUser({ guild, target: member.user, moderator: fakemod, reason });
  } else if (sanction === 'mute') {
    const durations = { green: 300000, yellow: 600000, red: 3600000 };
    const config = await GuildConfig.findOne({ guildId: guild.id });
    const level  = config?.moderation?.autoMod?.alertLevel || 'yellow';
    await muteUser({ guild, target: member, moderator: fakemod, reason, duration: durations[level] });
  } else if (sanction === 'kick') {
    await kickUser({ guild, target: member, moderator: fakemod, reason });
  } else if (sanction === 'ban') {
    await banUser({ guild, target: member, moderator: fakemod, reason });
  }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// VÉRIFICATIONS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

async function checkAutoMod(message) {
  if (!message.guild || message.author.bot) return;
  if (!message.member) return;

  // Ignorer les admins et modérateurs
  if (message.member.permissions.has('Administrator')) return;
  if (message.member.permissions.has('ManageMessages')) return;

  const config = await GuildConfig.findOne({ guildId: message.guild.id });
  if (!config?.moderation?.autoMod?.enabled) return;

  const autoMod   = config.moderation.autoMod;
  const level     = autoMod.alertLevel || 'yellow';
  const thresholds= autoMod.thresholds?.[level] || {};
  const sanctions = autoMod.sanctions || {};

  // Vérifier si le salon est ignoré
  if (autoMod.ignoredChannels?.includes(message.channel.id)) return;

  const userData   = getUserData(message.guild.id, message.author.id);
  const timeWindow = thresholds.timeWindow || 5000;
  const now        = Date.now();

  // ── 1. Spam de messages ──
  if (sanctions.messages !== 'ignore') {
    userData.messages = cleanOldEntries(userData.messages, timeWindow);
    userData.messages.push(now);
    if (userData.messages.length >= (thresholds.messages || 5)) {
      userData.messages = [];
      await applySanction(message, sanctions.messages, 'Spam de messages détecté');
      return;
    }
  }

  // ── 2. Spam de mentions ──
  if (sanctions.mentions !== 'ignore') {
    const mentionCount = message.mentions.users.size + message.mentions.roles.size;
    if (mentionCount > 0) {
      userData.mentions = cleanOldEntries(userData.mentions, timeWindow);
      for (let i = 0; i < mentionCount; i++) userData.mentions.push(now);
      if (userData.mentions.length >= (thresholds.mentions || 4)) {
        userData.mentions = [];
        await applySanction(message, sanctions.mentions, 'Spam de mentions détecté');
        return;
      }
    }
  }

  // ── 3. Spam de liens ──
  if (sanctions.links !== 'ignore') {
    const linkRegex = /(https?:\/\/[^\s]+)/gi;
    const links     = message.content.match(linkRegex) || [];
    if (links.length > 0) {
      userData.links = cleanOldEntries(userData.links, timeWindow);
      for (let i = 0; i < links.length; i++) userData.links.push(now);
      if (userData.links.length >= (thresholds.links || 3)) {
        userData.links = [];
        await applySanction(message, sanctions.links, 'Spam de liens détecté');
        return;
      }
    }
  }

  // ── 4. Spam d'embeds/fichiers ──
  if (sanctions.embeds !== 'ignore') {
    const embedCount = message.attachments.size + message.embeds.length;
    if (embedCount > 0) {
      userData.embeds = cleanOldEntries(userData.embeds, timeWindow);
      for (let i = 0; i < embedCount; i++) userData.embeds.push(now);
      if (userData.embeds.length >= (thresholds.embeds || 3)) {
        userData.embeds = [];
        await applySanction(message, sanctions.embeds, 'Spam de fichiers/embeds détecté');
        return;
      }
    }
  }

  // ── 5. Messages identiques ──
  if (sanctions.duplicates !== 'ignore') {
    if (message.content.length > 0) {
      const lastMsg = userData.lastMessage;
      if (lastMsg === message.content) {
        userData.duplicates = cleanOldEntries(userData.duplicates, timeWindow);
        userData.duplicates.push(now);
        if (userData.duplicates.length >= (thresholds.duplicates || 3)) {
          userData.duplicates = [];
          await applySanction(message, sanctions.duplicates, 'Messages identiques répétés');
          return;
        }
      } else {
        userData.duplicates = [];
      }
      userData.lastMessage = message.content;
    }
  }

  // ── 6. Majuscules excessives ──
  if (sanctions.caps !== 'ignore') {
    if (message.content.length > 10) {
      const upperCount = message.content.replace(/[^A-Z]/g, '').length;
      const totalLetters = message.content.replace(/[^a-zA-Z]/g, '').length;
      if (totalLetters > 0) {
        const capsPercent = (upperCount / totalLetters) * 100;
        if (capsPercent >= (thresholds.caps || 70)) {
          await applySanction(message, sanctions.caps, 'Majuscules excessives');
          return;
        }
      }
    }
  }

  // ── 7. Emojis excessifs ──
  if (sanctions.emojis !== 'ignore') {
    const emojiRegex = /(\p{Emoji_Presentation}|\p{Extended_Pictographic}|<a?:\w+:\d+>)/gu;
    const emojis     = message.content.match(emojiRegex) || [];
    if (emojis.length >= (thresholds.emojis || 10)) {
      await applySanction(message, sanctions.emojis, 'Emojis excessifs');
      return;
    }
  }
}

module.exports = { checkAutoMod };