const { EconomyConfig, Wallet } = require('../database/models');

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// HELPERS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

async function getConfig(guildId) {
  let config = await EconomyConfig.findOne({ guildId });
  if (!config) config = await EconomyConfig.create({ guildId });
  return config;
}

async function getWallet(guildId, userId) {
  let wallet = await Wallet.findOne({ guildId, userId });
  if (!wallet) wallet = await Wallet.create({ guildId, userId });
  return wallet;
}

function formatMoney(amount, config) {
  return `${config.currencyEmoji} **${amount.toLocaleString('fr-FR')}** ${config.currencyName}`;
}

function formatCooldown(ms) {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const parts = [];
  if (h) parts.push(`${h}h`);
  if (m) parts.push(`${m}m`);
  if (s) parts.push(`${s}s`);
  return parts.join(' ') || '0s';
}

async function addMoney(guildId, userId, amount) {
  const wallet = await getWallet(guildId, userId);
  wallet.balance     += amount;
  wallet.totalEarned += amount;
  await wallet.save();
  return wallet;
}

async function removeMoney(guildId, userId, amount) {
  const wallet = await getWallet(guildId, userId);
  wallet.balance   = Math.max(0, wallet.balance - amount);
  wallet.totalSpent += amount;
  await wallet.save();
  return wallet;
}

async function transferMoney(guildId, fromUserId, toUserId, amount) {
  const from = await getWallet(guildId, fromUserId);
  if (from.balance < amount) return { success: false, reason: 'insufficient_funds' };
  from.balance    -= amount;
  from.totalSpent += amount;
  await from.save();
  await addMoney(guildId, toUserId, amount);
  return { success: true };
}

module.exports = { getConfig, getWallet, formatMoney, formatCooldown, addMoney, removeMoney, transferMoney };