const mongoose = require('mongoose');

const InfractionSchema = new mongoose.Schema({
  guildId:    { type: String, required: true },
  userId:     { type: String, required: true },
  modId:      { type: String, required: true },
  type:       { type: String, enum: ['warn', 'mute', 'kick', 'ban', 'unmute', 'unban'], required: true },
  reason:     { type: String, default: 'Aucune raison fournie' },
  duration:   { type: Number, default: null },
  expiresAt:  { type: Date, default: null },
  active:     { type: Boolean, default: true },
  caseId:     { type: Number, required: true },
  createdAt:  { type: Date, default: Date.now },
});

const GuildConfigSchema = new mongoose.Schema({
  guildId:    { type: String, required: true, unique: true },
  caseCounter: { type: Number, default: 0 },
  logs: {
    global:       String,
    messages:     String,
    roles:        String,
    server:       String,
    members:      String,
    invites:      String,
    memberUpdate: String,
    moderation:   String,
    channels:     String,
    emoji:        String,
    stickers:     String,
    threads:      String,
    voice:        String,
    tickets:      String,
    captcha:      String,
    boost:        String,
  },
  moderation: {
    modRole:    String,
    adminRole:  String,
    muteRole:   String,
    autoMod: {
  enabled:       { type: Boolean, default: false },
  alertLevel:    { type: String, enum: ['green', 'yellow', 'red'], default: 'yellow' },
  ignoredChannels: [String],
  sanctions: {
    messages:    { type: String, enum: ['ignore', 'delete', 'warn', 'mute', 'kick', 'ban'], default: 'warn' },
    mentions:    { type: String, enum: ['ignore', 'delete', 'warn', 'mute', 'kick', 'ban'], default: 'mute' },
    links:       { type: String, enum: ['ignore', 'delete', 'warn', 'mute', 'kick', 'ban'], default: 'delete' },
    embeds:      { type: String, enum: ['ignore', 'delete', 'warn', 'mute', 'kick', 'ban'], default: 'delete' },
    duplicates:  { type: String, enum: ['ignore', 'delete', 'warn', 'mute', 'kick', 'ban'], default: 'warn' },
    caps:        { type: String, enum: ['ignore', 'delete', 'warn', 'mute', 'kick', 'ban'], default: 'delete' },
    emojis:      { type: String, enum: ['ignore', 'delete', 'warn', 'mute', 'kick', 'ban'], default: 'delete' },
  },
  thresholds: {
    green: {
      messages:   { type: Number, default: 8 },
      mentions:   { type: Number, default: 6 },
      links:      { type: Number, default: 5 },
      embeds:     { type: Number, default: 5 },
      duplicates: { type: Number, default: 5 },
      caps:       { type: Number, default: 80 },
      emojis:     { type: Number, default: 15 },
      timeWindow: { type: Number, default: 8000 },
    },
    yellow: {
      messages:   { type: Number, default: 5 },
      mentions:   { type: Number, default: 4 },
      links:      { type: Number, default: 3 },
      embeds:     { type: Number, default: 3 },
      duplicates: { type: Number, default: 3 },
      caps:       { type: Number, default: 70 },
      emojis:     { type: Number, default: 10 },
      timeWindow: { type: Number, default: 5000 },
    },
    red: {
      messages:   { type: Number, default: 3 },
      mentions:   { type: Number, default: 2 },
      links:      { type: Number, default: 1 },
      embeds:     { type: Number, default: 1 },
      duplicates: { type: Number, default: 2 },
      caps:       { type: Number, default: 60 },
      emojis:     { type: Number, default: 5 },
      timeWindow: { type: Number, default: 3000 },
    },
  },
},
    warnThresholds: [
      {
        count:    Number,
        action:   { type: String, enum: ['mute', 'kick', 'ban'] },
        duration: Number,
      }
    ],
  },
  tickets: {
    category:     String,
    logsChannel:  String,
    supportRole:  String,
    panels: [
      {
        panelId:      String,
        channelId:    String,
        messageId:    String,
        title:        String,
        description:  String,
        color:        String,
        types: [
          {
            id:          String,
            label:       String,
            emoji:       String,
            description: String,
            staffRoles:  [String],
          }
        ],
      }
    ],
  },
  captcha: {
    enabled:        { type: Boolean, default: false },
    channelId:      String,
    unverifiedRole: String,
    verifiedRole:   String,
    kickOnFail:     { type: Boolean, default: false },
    maxAttempts:    { type: Number, default: 3 },
    timeout:        { type: Number, default: 300000 },
  },
  welcome: {
    enabled:   { type: Boolean, default: false },
    channelId: String,
    embedName: String,
    message:   String,
    dmMessage: String,
    roles:     [String],
  },
  goodbye: {
    enabled:   { type: Boolean, default: false },
    channelId: String,
    embedName: String,
  },
  boost: {
    enabled:   { type: Boolean, default: false },
    channelId: String,
    embedName: String,
  },
});

const TicketSchema = new mongoose.Schema({
  guildId:      { type: String, required: true },
  channelId:    { type: String, required: true, unique: true },
  userId:       { type: String, required: true },
  panelId:      String,
  typeId:       String,
  ticketNumber: { type: Number, required: true },
  subject:      String,
  status:       { type: String, enum: ['open', 'claimed', 'closed', 'deleted'], default: 'open' },
  claimedBy:    String,
  staffNotes:   String,
  priority:     { type: String, enum: ['low', 'medium', 'high', 'urgent'], default: 'medium' },
  tags:         [String],
  ratingScore:  Number,
  ratingComment:String,
  openedAt:     { type: Date, default: Date.now },
  closedAt:     Date,
  closedBy:     String,
  closeReason:  String,
});

const CaptchaSchema = new mongoose.Schema({
  guildId:   { type: String, required: true },
  userId:    { type: String, required: true },
  code:      { type: String, required: true },
  attempts:  { type: Number, default: 0 },
  verified:  { type: Boolean, default: false },
  expiresAt: { type: Date, required: true },
  messageId: { type: String, default: null },
  channelId: { type: String, default: null },
  createdAt: { type: Date, default: Date.now },
});

const TicketCounterSchema = new mongoose.Schema({
  guildId: { type: String, required: true, unique: true },
  count:   { type: Number, default: 0 },
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MODÈLE : EMBEDS PERSONNALISÉS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const CustomEmbedSchema = new mongoose.Schema({
  guildId:     { type: String, required: true },
  name:        { type: String, required: true },
  title:       { type: String, default: null },
  description: { type: String, default: null },
  color:       { type: String, default: '#5865F2' },
  image:       { type: String, default: null },
  footer:      { type: String, default: null },
  createdAt:   { type: Date, default: Date.now },
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MODÈLE : ÉCONOMIE SERVEUR
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const EconomyConfigSchema = new mongoose.Schema({
  guildId:      { type: String, required: true, unique: true },
  currencyName: { type: String, default: 'coins' },
  currencyEmoji:{ type: String, default: '🪙' },
  work: {
    minAmount:  { type: Number, default: 50 },
    maxAmount:  { type: Number, default: 200 },
    cooldown:   { type: Number, default: 3600000 }, // 1h en ms
  },
  rob: {
    enabled:       { type: Boolean, default: true },
    successChance: { type: Number, default: 40 },   // % de réussite
    lossMultiplier:{ type: Number, default: 2 },    // x2 si pris
    workCooldown:  { type: Number, default: 3600000 }, // cooldown /work si pris
  },
  daily: {
    amount:   { type: Number, default: 500 },
    cooldown: { type: Number, default: 86400000 }, // 24h
  },
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MODÈLE : SOLDE UTILISATEUR
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const WalletSchema = new mongoose.Schema({
  guildId:      { type: String, required: true },
  userId:       { type: String, required: true },
  balance:      { type: Number, default: 0 },
  lastWork:     { type: Date, default: null },
  lastDaily:    { type: Date, default: null },
  lastRob:      { type: Date, default: null },
  robCooldown:  { type: Date, default: null }, // cooldown /work si pris en flag
  totalEarned:  { type: Number, default: 0 },
  totalSpent:   { type: Number, default: 0 },
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MODÈLE : ARTICLES DE LA BOUTIQUE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const ShopItemSchema = new mongoose.Schema({
  guildId:     { type: String, required: true },
  name:        { type: String, required: true },
  description: { type: String, default: 'Aucune description' },
  price:       { type: Number, required: true },
  emoji:       { type: String, default: '📦' },
  stock:       { type: Number, default: -1 }, // -1 = illimité
  roleReward:  { type: String, default: null }, // rôle attribué à l'achat
  createdAt:   { type: Date, default: Date.now },
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MODÈLE : INVENTAIRE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const InventorySchema = new mongoose.Schema({
  guildId:  { type: String, required: true },
  userId:   { type: String, required: true },
  itemId:   { type: mongoose.Schema.Types.ObjectId, ref: 'ShopItem' },
  itemName: { type: String, required: true },
  itemEmoji:{ type: String, default: '📦' },
  quantity: { type: Number, default: 1 },
  boughtAt: { type: Date, default: Date.now },
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MODÈLE : CONFIG NIVEAUX
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const LevelConfigSchema = new mongoose.Schema({
  guildId:        { type: String, required: true, unique: true },
  enabled:        { type: Boolean, default: false },
  channelId:      { type: String, default: null },
  xpPerShortMsg:  { type: Number, default: 10 },
  xpPerLongMsg:   { type: Number, default: 25 },
  cooldown:       { type: Number, default: 60000 }, // 1 min
  curve:          { type: String, enum: ['exponential', 'linear', 'stable'], default: 'exponential' },
  ignoredChannels:{ type: [String], default: [] },
  roles: [
    {
      level:  { type: Number, required: true },
      roleId: { type: String, required: true },
    }
  ],
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MODÈLE : XP UTILISATEUR
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const UserLevelSchema = new mongoose.Schema({
  guildId:   { type: String, required: true },
  userId:    { type: String, required: true },
  xp:        { type: Number, default: 0 },
  level:     { type: Number, default: 0 },
  totalXp:   { type: Number, default: 0 },
  lastXpAt:  { type: Date, default: null },
});

const Infraction    = mongoose.model('Infraction', InfractionSchema);
const GuildConfig   = mongoose.model('GuildConfig', GuildConfigSchema);
const Ticket        = mongoose.model('Ticket', TicketSchema);
const Captcha       = mongoose.model('Captcha', CaptchaSchema);
const TicketCounter = mongoose.model('TicketCounter', TicketCounterSchema);
const CustomEmbed   = mongoose.model('CustomEmbed', CustomEmbedSchema);
const EconomyConfig = mongoose.model('EconomyConfig', EconomyConfigSchema);
const Wallet        = mongoose.model('Wallet', WalletSchema);
const ShopItem      = mongoose.model('ShopItem', ShopItemSchema);
const Inventory     = mongoose.model('Inventory', InventorySchema);
const LevelConfig   = mongoose.model('LevelConfig', LevelConfigSchema);
const UserLevel     = mongoose.model('UserLevel', UserLevelSchema);

module.exports = { Infraction, GuildConfig, Ticket, Captcha, TicketCounter, CustomEmbed, EconomyConfig, Wallet, ShopItem, Inventory, LevelConfig, UserLevel };