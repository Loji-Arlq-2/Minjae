const {
  SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder,
} = require('discord.js');
const { EconomyConfig } = require('../../database/models');
const { getConfig, formatMoney } = require('../../utils/economy');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('economy')
    .setDescription('Configurer le système d\'économie')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand(sub => sub
      .setName('setup')
      .setDescription('Configurer la monnaie du serveur')
      .addStringOption(o => o.setName('nom').setDescription('Nom de la monnaie ex: PièceD\'or').setRequired(true))
      .addStringOption(o => o.setName('emoji').setDescription('Emoji de la monnaie ex: 🪙').setRequired(true))
    )
    .addSubcommand(sub => sub
      .setName('info')
      .setDescription('Voir la configuration de l\'économie')
    )
    .addSubcommand(sub => sub
      .setName('work-config')
      .setDescription('Configurer le /work')
      .addIntegerOption(o => o.setName('min').setDescription('Montant minimum gagné').setMinValue(1))
      .addIntegerOption(o => o.setName('max').setDescription('Montant maximum gagné').setMinValue(1))
      .addIntegerOption(o => o.setName('cooldown').setDescription('Cooldown en minutes').setMinValue(1))
    )
    .addSubcommand(sub => sub
      .setName('rob-config')
      .setDescription('Configurer le /rob')
      .addIntegerOption(o => o.setName('chance').setDescription('Chance de réussite en %').setMinValue(1).setMaxValue(99))
      .addNumberOption(o => o.setName('multiplicateur').setDescription('Multiplicateur de perte si pris ex: 2').setMinValue(1))
      .addIntegerOption(o => o.setName('cooldown_work').setDescription('Cooldown /work si pris en minutes').setMinValue(1))
    )
    .addSubcommand(sub => sub
      .setName('daily-config')
      .setDescription('Configurer le /daily')
      .addIntegerOption(o => o.setName('montant').setDescription('Montant du daily').setMinValue(1))
    )
    .addSubcommand(sub => sub
      .setName('give')
      .setDescription('Donner de l\'argent à un membre')
      .addUserOption(o => o.setName('membre').setDescription('Membre').setRequired(true))
      .addIntegerOption(o => o.setName('montant').setDescription('Montant').setRequired(true).setMinValue(1))
    )
    .addSubcommand(sub => sub
      .setName('remove')
      .setDescription('Retirer de l\'argent à un membre')
      .addUserOption(o => o.setName('membre').setDescription('Membre').setRequired(true))
      .addIntegerOption(o => o.setName('montant').setDescription('Montant').setRequired(true).setMinValue(1))
    )
    .addSubcommand(sub => sub
      .setName('reset')
      .setDescription('Réinitialiser le solde d\'un membre')
      .addUserOption(o => o.setName('membre').setDescription('Membre').setRequired(true))
    ),

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    await interaction.deferReply({ ephemeral: true });

    const config = await getConfig(interaction.guildId);

    // ── SETUP ──
    if (sub === 'setup') {
      const nom   = interaction.options.getString('nom');
      const emoji = interaction.options.getString('emoji');

      config.currencyName  = nom;
      config.currencyEmoji = emoji;
      await config.save();

      await interaction.editReply({ content: `✅ Monnaie configurée : ${emoji} **${nom}**` });
    }

    // ── INFO ──
    if (sub === 'info') {
      const embed = new EmbedBuilder()
        .setColor(0xFFD700)
        .setTitle('💰 Configuration économie')
        .addFields(
          { name: 'Monnaie',           value: `${config.currencyEmoji} ${config.currencyName}`, inline: true },
          { name: '💼 Work min/max',   value: `${config.work.minAmount} / ${config.work.maxAmount}`, inline: true },
          { name: '⏱️ Work cooldown',  value: `${config.work.cooldown / 60000} min`, inline: true },
          { name: '🎲 Rob chance',     value: `${config.rob.successChance}%`, inline: true },
          { name: '📉 Rob multiplicateur', value: `x${config.rob.lossMultiplier}`, inline: true },
          { name: '⏱️ Rob work cooldown', value: `${config.rob.workCooldown / 60000} min`, inline: true },
          { name: '🎁 Daily montant',  value: `${config.daily.amount}`, inline: true },
        )
        .setTimestamp();

      await interaction.editReply({ embeds: [embed] });
    }

    // ── WORK CONFIG ──
    if (sub === 'work-config') {
      const min      = interaction.options.getInteger('min');
      const max      = interaction.options.getInteger('max');
      const cooldown = interaction.options.getInteger('cooldown');

      if (min) config.work.minAmount = min;
      if (max) config.work.maxAmount = max;
      if (cooldown) config.work.cooldown = cooldown * 60000;

      config.markModified('work');
      await config.save();

      await interaction.editReply({ content: '✅ Configuration /work mise à jour !' });
    }

    // ── ROB CONFIG ──
    if (sub === 'rob-config') {
      const chance   = interaction.options.getInteger('chance');
      const multi    = interaction.options.getNumber('multiplicateur');
      const cooldown = interaction.options.getInteger('cooldown_work');

      if (chance)   config.rob.successChance  = chance;
      if (multi)    config.rob.lossMultiplier  = multi;
      if (cooldown) config.rob.workCooldown    = cooldown * 60000;

      config.markModified('rob');
      await config.save();

      await interaction.editReply({ content: '✅ Configuration /rob mise à jour !' });
    }

    // ── DAILY CONFIG ──
    if (sub === 'daily-config') {
      const montant = interaction.options.getInteger('montant');
      if (montant) config.daily.amount = montant;
      config.markModified('daily');
      await config.save();
      await interaction.editReply({ content: '✅ Configuration /daily mise à jour !' });
    }

    // ── GIVE ──
    if (sub === 'give') {
      const user    = interaction.options.getUser('membre');
      const montant = interaction.options.getInteger('montant');
      const { addMoney } = require('../../utils/economy');
      const wallet = await addMoney(interaction.guildId, user.id, montant);

      await interaction.editReply({ content: `✅ ${formatMoney(montant, config)} ajouté à <@${user.id}>. Nouveau solde : ${formatMoney(wallet.balance, config)}` });
    }

    // ── REMOVE ──
    if (sub === 'remove') {
      const user    = interaction.options.getUser('membre');
      const montant = interaction.options.getInteger('montant');
      const { removeMoney } = require('../../utils/economy');
      const wallet = await removeMoney(interaction.guildId, user.id, montant);

      await interaction.editReply({ content: `✅ ${formatMoney(montant, config)} retiré à <@${user.id}>. Nouveau solde : ${formatMoney(wallet.balance, config)}` });
    }

    // ── RESET ──
    if (sub === 'reset') {
      const user = interaction.options.getUser('membre');
      const { Wallet } = require('../../database/models');
      await Wallet.findOneAndUpdate(
        { guildId: interaction.guildId, userId: user.id },
        { balance: 0, totalEarned: 0, totalSpent: 0 },
        { upsert: true }
      );

      await interaction.editReply({ content: `✅ Solde de <@${user.id}> réinitialisé.` });
    }
  },
};