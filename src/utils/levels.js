const { LevelConfig, UserLevel } = require('../database/models');

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// FORMULES XP
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function xpRequiredForLevel(level, curve) {
  if (level <= 0) return 0;
  switch (curve) {
    case 'exponential': return Math.floor(100 * Math.pow(level, 1.5));
    case 'linear':      return 100 * level;
    case 'stable':      return 500;
    default:            return Math.floor(100 * Math.pow(level, 1.5));
  }
}

function totalXpForLevel(level, curve) {
  let total = 0;
  for (let i = 1; i <= level; i++) {
    total += xpRequiredForLevel(i, curve);
  }
  return total;
}

function getLevelFromTotalXp(totalXp, curve) {
  let level = 0;
  let xpNeeded = 0;
  while (true) {
    xpNeeded += xpRequiredForLevel(level + 1, curve);
    if (totalXp < xpNeeded) break;
    level++;
  }
  return level;
}

function progressBar(current, needed, length = 10) {
  const filled  = Math.round((current / needed) * length);
  const empty   = length - filled;
  return '█'.repeat(Math.max(0, filled)) + '░'.repeat(Math.max(0, empty));
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// HELPERS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

async function getConfig(guildId) {
  let config = await LevelConfig.findOne({ guildId });
  if (!config) config = await LevelConfig.create({ guildId });
  return config;
}

async function getUserLevel(guildId, userId) {
  let user = await UserLevel.findOne({ guildId, userId });
  if (!user) user = await UserLevel.create({ guildId, userId });
  return user;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// AJOUTER DE L'XP
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

async function addXp(guild, member, amount, config) {
  const user     = await getUserLevel(guild.id, member.id);
  const oldLevel = user.level;

  user.xp      += amount;
  user.totalXp += amount;

  // Recalculer le niveau
  const newLevel = getLevelFromTotalXp(user.totalXp, config.curve);
  user.level     = newLevel;

  // XP restant dans le niveau actuel
  const xpForCurrentLevel = totalXpForLevel(newLevel, config.curve);
  user.xp = user.totalXp - xpForCurrentLevel;

  await user.save();

  // Level up !
  if (newLevel > oldLevel) {
    await handleLevelUp(guild, member, newLevel, config);
  }

  return { user, leveledUp: newLevel > oldLevel, newLevel };
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// GÉRER LE LEVEL UP
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

async function handleLevelUp(guild, member, newLevel, config) {
  const { EmbedBuilder } = require('discord.js');

  // Attribuer les rôles du niveau
  const roleRewards = config.roles.filter(r => r.level <= newLevel);
  for (const reward of roleRewards) {
    await member.roles.add(reward.roleId).catch(() => {});
  }

  // Annoncer le level up
  if (!config.channelId) return;
  const channel = guild.channels.cache.get(config.channelId);
  if (!channel) return;

  const xpNeeded = xpRequiredForLevel(newLevel + 1, config.curve);

  const embed = new EmbedBuilder()
    .setColor(0xFFD700)
    .setTitle('🎉 Niveau supérieur !')
    .setDescription(`Félicitations <@${member.id}> ! Tu viens d'atteindre le **niveau ${newLevel}** !`)
    .setThumbnail(member.user.displayAvatarURL())
    .addFields(
      { name: '⭐ Niveau atteint', value: `**${newLevel}**`, inline: true },
      { name: '📈 XP pour le prochain', value: `**${xpNeeded}** XP`, inline: true },
    )
    .setFooter({ text: `Continue comme ça !` })
    .setTimestamp();

  // Vérifier si un rôle est attribué à ce niveau
  const roleReward = config.roles.find(r => r.level === newLevel);
  if (roleReward) {
    embed.addFields({ name: '🎭 Rôle obtenu', value: `<@&${roleReward.roleId}>`, inline: true });
  }

  await channel.send({ content: `<@${member.id}>`, embeds: [embed] }).catch(() => {});
}

module.exports = {
  xpRequiredForLevel, totalXpForLevel, getLevelFromTotalXp,
  progressBar, getConfig, getUserLevel, addXp,
};