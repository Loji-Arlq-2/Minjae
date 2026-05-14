const fs   = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const { REST } = require('@discordjs/rest');
const { Routes } = require('discord-api-types/v10');

// Générer les fichiers d'events
const eventsDir = path.join(__dirname, 'events');

const events = {
  'ready.js': `const { ActivityType } = require('discord.js');
module.exports = {
  name: 'ready', once: true,
  async execute(client) {
    console.log('✅ Connecté en tant que ' + client.user.tag);
    client.user.setPresence({ activities: [{ name: client.guilds.cache.size + ' serveurs', type: ActivityType.Watching }], status: 'online' });
    require('../tasks/cronJobs')(client);
  },
};`,

  'messageDelete.js': `const { logMessageDelete } = require('../utils/logging');
module.exports = { name: 'messageDelete', async execute(message) { await logMessageDelete(message); } };`,

  'messageUpdate.js': `const { logMessageUpdate } = require('../utils/logging');
module.exports = { name: 'messageUpdate', async execute(oldMsg, newMsg) { await logMessageUpdate(oldMsg, newMsg); } };`,

  'guildMemberAdd.js': `const { logMemberJoin } = require('../utils/logging');
const { sendCaptcha } = require('../utils/captcha');
const { GuildConfig, CustomEmbed } = require('../database/models');
const { buildEmbed } = require('../commands/admin/embed');
module.exports = {
  name: 'guildMemberAdd',
  async execute(member) {
    await logMemberJoin(member);
    const config = await GuildConfig.findOne({ guildId: member.guild.id });
    if (config?.captcha?.enabled) {
      if (config.captcha.unverifiedRole) await member.roles.add(config.captcha.unverifiedRole).catch(() => {});
      await sendCaptcha(member, config);
    }
    if (config?.welcome?.enabled && config.welcome.channelId) {
      const ch = member.guild.channels.cache.get(config.welcome.channelId);
      if (ch) {
        if (config.welcome.embedName) {
          const embedData = await CustomEmbed.findOne({ guildId: member.guild.id, name: config.welcome.embedName });
          if (embedData) {
            const embed = buildEmbed(embedData, member);
            await ch.send({ embeds: [embed] });
          }
        } else if (config.welcome.message) {
          let msg = config.welcome.message.replace('{user}', '<@' + member.id + '>').replace('{server}', member.guild.name).replace('{count}', member.guild.memberCount);
          await ch.send(msg);
        }
      }
      for (const roleId of (config.welcome.roles || [])) await member.roles.add(roleId).catch(() => {});
    }
  },
};`,

  'guildMemberRemove.js': `const { logMemberLeave } = require('../utils/logging');
const { GuildConfig, CustomEmbed, Captcha } = require('../database/models');
const { buildEmbed } = require('../commands/admin/embed');
const { deleteCaptchaMessage } = require('../utils/captcha');
module.exports = {
  name: 'guildMemberRemove',
  async execute(member) {
    await logMemberLeave(member);

    // Supprimer le message captcha si la personne quitte
    const record = await Captcha.findOne({ guildId: member.guild.id, userId: member.id, verified: false });
    if (record) {
      await deleteCaptchaMessage(member.guild, record);
      await record.deleteOne();
    }

    const config = await GuildConfig.findOne({ guildId: member.guild.id });
    if (config?.goodbye?.enabled && config.goodbye.channelId) {
      const ch = member.guild.channels.cache.get(config.goodbye.channelId);
      if (ch && config.goodbye.embedName) {
        const embedData = await CustomEmbed.findOne({ guildId: member.guild.id, name: config.goodbye.embedName });
        if (embedData) {
          const embed = buildEmbed(embedData, member);
          await ch.send({ embeds: [embed] });
        }
      }
    }
  },
};`,

  'voiceStateUpdate.js': `const { logVoiceState } = require('../utils/logging');
module.exports = { name: 'voiceStateUpdate', async execute(oldState, newState) { await logVoiceState(oldState, newState); } };`,

  'guildMemberUpdate.js': `const { logMemberRolesUpdate } = require('../utils/logging');
const { GuildConfig, CustomEmbed } = require('../database/models');
const { buildEmbed } = require('../commands/admin/embed');
const { EmbedBuilder } = require('discord.js');
module.exports = {
  name: 'guildMemberUpdate',
  async execute(oldMember, newMember) {
    await logMemberRolesUpdate(oldMember, newMember);

    // Détecter un nouveau boost
    const wasBosting = oldMember.premiumSince;
    const isBosting  = newMember.premiumSince;

    if (!wasBosting && isBosting) {
      const config = await GuildConfig.findOne({ guildId: newMember.guild.id });

      // Message de boost
      if (config?.boost?.enabled && config.boost.channelId) {
        const ch = newMember.guild.channels.cache.get(config.boost.channelId);
        if (ch && config.boost.embedName) {
          const embedData = await CustomEmbed.findOne({ guildId: newMember.guild.id, name: config.boost.embedName });
          if (embedData) {
            const embed = buildEmbed(embedData, newMember);
            await ch.send({ content: \`<@\${newMember.id}>\`, embeds: [embed] });
          }
        }
      }

      // Log boost
      const logChannelId = config?.logs?.boost || config?.logs?.global;
      if (logChannelId) {
        const logChannel = newMember.guild.channels.cache.get(logChannelId);
        if (logChannel) {
          const logEmbed = new EmbedBuilder()
            .setColor(0xFF73FA)
            .setTitle('🚀 Nouveau boost !')
            .setDescription(\`<@\${newMember.id}> vient de booster le serveur !\`)
            .setThumbnail(newMember.user.displayAvatarURL())
            .addFields(
              { name: '👤 Membre',    value: \`<@\${newMember.id}> (\\\`\${newMember.user.tag}\\\`)\`, inline: true },
              { name: '🚀 Boosts',    value: \`\${newMember.guild.premiumSubscriptionCount}\`, inline: true },
              { name: '⭐ Niveau',    value: \`Niveau \${newMember.guild.premiumTier}\`, inline: true },
            )
            .setFooter({ text: \`ID: \${newMember.id}\` })
            .setTimestamp();
          await logChannel.send({ embeds: [logEmbed] }).catch(() => {});
        }
      }
    }
  },
};`,

  'inviteCreate.js': `const { logInviteCreate } = require('../utils/logging');
module.exports = { name: 'inviteCreate', async execute(invite) { await logInviteCreate(invite); } };`,

  'inviteDelete.js': `const { logInviteDelete } = require('../utils/logging');
module.exports = { name: 'inviteDelete', async execute(invite) { await logInviteDelete(invite); } };`,

  'channelCreate.js': `const { logChannelCreate } = require('../utils/logging');
module.exports = { name: 'channelCreate', async execute(channel) { await logChannelCreate(channel); } };`,

  'channelDelete.js': `const { logChannelDelete } = require('../utils/logging');
module.exports = { name: 'channelDelete', async execute(channel) { await logChannelDelete(channel); } };`,

  'channelUpdate.js': `const { logChannelUpdate } = require('../utils/logging');
module.exports = { name: 'channelUpdate', async execute(oldChannel, newChannel) { await logChannelUpdate(oldChannel, newChannel); } };`,

  'threadCreate.js': `const { logThreadCreate } = require('../utils/logging');
module.exports = { name: 'threadCreate', async execute(thread) { await logThreadCreate(thread); } };`,

  'threadDelete.js': `const { logThreadDelete } = require('../utils/logging');
module.exports = { name: 'threadDelete', async execute(thread) { await logThreadDelete(thread); } };`,

  'roleCreate.js': `const { logRoleCreate } = require('../utils/logging');
module.exports = { name: 'roleCreate', async execute(role) { await logRoleCreate(role); } };`,

  'roleDelete.js': `const { logRoleDelete } = require('../utils/logging');
module.exports = { name: 'roleDelete', async execute(role) { await logRoleDelete(role); } };`,

  'roleUpdate.js': `const { logRoleUpdate } = require('../utils/logging');
module.exports = { name: 'roleUpdate', async execute(oldRole, newRole) { await logRoleUpdate(oldRole, newRole); } };`,

  'guildUpdate.js': `const { logGuildUpdate } = require('../utils/logging');
module.exports = { name: 'guildUpdate', async execute(oldGuild, newGuild) { await logGuildUpdate(oldGuild, newGuild); } };`,

  'emojiCreate.js': `const { logEmojiCreate } = require('../utils/logging');
module.exports = { name: 'emojiCreate', async execute(emoji) { await logEmojiCreate(emoji); } };`,

  'emojiDelete.js': `const { logEmojiDelete } = require('../utils/logging');
module.exports = { name: 'emojiDelete', async execute(emoji) { await logEmojiDelete(emoji); } };`,

  'stickerCreate.js': `const { logStickerCreate } = require('../utils/logging');
module.exports = { name: 'stickerCreate', async execute(sticker) { await logStickerCreate(sticker); } };`,

  'stickerDelete.js': `const { logStickerDelete } = require('../utils/logging');
module.exports = { name: 'stickerDelete', async execute(sticker) { await logStickerDelete(sticker); } };`,

  'messageCreate.js': `const { GuildConfig, LevelConfig } = require('../database/models');
const { verifyCaptcha } = require('../utils/captcha');
const { checkAutoMod } = require('../utils/automod');
const { getConfig, addXp } = require('../utils/levels');

module.exports = {
  name: 'messageCreate',
  async execute(message, client) {
    if (message.author.bot || !message.guild) return;

    const config = await GuildConfig.findOne({ guildId: message.guild.id });

    // ── Captcha vérification ──
    if (config?.captcha?.enabled && config.captcha.channelId === message.channel.id) {
      const result = await verifyCaptcha(message.member, message.content, config);
      await message.delete().catch(() => {});
      let reply;
      if (result.success) reply = '✅ <@' + message.author.id + '> Vérifié ! Accès accordé.';
      else if (result.reason === 'wrong_code') reply = '❌ <@' + message.author.id + '> Code incorrect. Encore **' + result.remaining + '** tentative(s).';
      else reply = '🚫 <@' + message.author.id + '> Trop de tentatives / captcha expiré.';
      if (reply) message.channel.send({ content: reply }).then(m => setTimeout(() => m.delete().catch(() => {}), 6000));
      return;
    }

    // ── Anti-spam ──
    await checkAutoMod(message);

    // ── Système de niveaux ──
    const levelConfig = await getConfig(message.guild.id);
    if (levelConfig?.enabled) {
      if (levelConfig.ignoredChannels?.includes(message.channel.id)) return;

      const now      = Date.now();
      const { UserLevel } = require('../database/models');
      const userLevel = await UserLevel.findOne({ guildId: message.guild.id, userId: message.author.id });

      // Vérifier le cooldown
      if (userLevel?.lastXpAt && (now - userLevel.lastXpAt.getTime()) < levelConfig.cooldown) return;

      // Calculer l'XP gagné
      const xpGain = message.content.length > 200 ? levelConfig.xpPerLongMsg : levelConfig.xpPerShortMsg;

      // Mettre à jour lastXpAt
      if (userLevel) {
        userLevel.lastXpAt = new Date();
        await userLevel.save();
      }

      await addXp(message.guild, message.member, xpGain, levelConfig);
    }
  },
};`,
};

// Écrire les fichiers d'events
for (const [filename, content] of Object.entries(events)) {
  fs.writeFileSync(path.join(eventsDir, filename), content);
}
console.log('✅ Fichiers d\'events générés');

// Générer les fichiers de commandes individuels
const modDir   = path.join(__dirname, 'commands/moderation');
const adminDir = path.join(__dirname, 'commands/admin');

const modCmds = ['warn', 'mute', 'unmute', 'kick', 'ban', 'unban', 'infractions', 'clear', 'unwarn'];
const adminCmds  = ['ticketPanel', 'ticketConfig', 'ticketList', 'captchaConfig', 'logsConfig', 'serverinfo', 'userinfo'];
const adminFiles = ['ticket-embed', 'ticket-config', 'ticket-list', 'captcha-config', 'logs-config', 'serverinfo', 'userinfo'];

for (const name of modCmds) {
  fs.writeFileSync(path.join(modDir, `${name}.js`), `module.exports = require('./_commands').${name};`);
}

adminCmds.forEach((name, i) => {
  fs.writeFileSync(path.join(adminDir, `${adminFiles[i]}.js`), `module.exports = require('./_commands').${name};`);
});

console.log('✅ Fichiers de commandes générés');

// Déployer les slash commands
async function deploy() {
  const commands = [];
  const dirs = [modDir, adminDir];

  for (const dir of dirs) {
    const files = fs.readdirSync(dir).filter(f => f.endsWith('.js') && !f.startsWith('_'));
    for (const file of files) {
      try {
        const cmd = require(path.join(dir, file));
        if (cmd.data) commands.push(cmd.data.toJSON());
      } catch (e) { console.error(`Erreur ${file}:`, e.message); }
    }
  }

  const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);

  try {
    console.log(`\n📡 Déploiement de ${commands.length} commandes...`);
    if (process.env.GUILD_ID) {
      await rest.put(Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID), { body: commands });
      console.log('✅ Commandes déployées sur le serveur (instantané) !');
    } else {
      await rest.put(Routes.applicationCommands(process.env.CLIENT_ID), { body: commands });
      console.log('✅ Commandes déployées globalement !');
    }
  } catch (error) {
    console.error('❌ Erreur de déploiement:', error);
  }
}

deploy();