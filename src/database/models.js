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
  },
  moderation: {
    modRole:    String,
    adminRole:  String,
    muteRole:   String,
    autoMod: {
      enabled:          { type: Boolean, default: false },
      antiSpam:         { type: Boolean, default: true },
      antiLinks:        { type: Boolean, default: false },
      antiMassMention:  { type: Boolean, default: true },
      maxMentions:      { type: Number, default: 5 },
      maxMessages:      { type: Number, default: 5 },
      timeWindow:       { type: Number, default: 5000 },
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
    message:   String,
    dmMessage: String,
    roles:     [String],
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
  createdAt: { type: Date, default: Date.now },
});

const TicketCounterSchema = new mongoose.Schema({
  guildId: { type: String, required: true, unique: true },
  count:   { type: Number, default: 0 },
});

const Infraction    = mongoose.model('Infraction', InfractionSchema);
const GuildConfig   = mongoose.model('GuildConfig', GuildConfigSchema);
const Ticket        = mongoose.model('Ticket', TicketSchema);
const Captcha       = mongoose.model('Captcha', CaptchaSchema);
const TicketCounter = mongoose.model('TicketCounter', TicketCounterSchema);

module.exports = { Infraction, GuildConfig, Ticket, Captcha, TicketCounter };