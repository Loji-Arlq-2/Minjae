const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getConfig, getWallet, formatMoney, formatCooldown, addMoney, removeMoney } = require('../../utils/economy');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('rob')
    .setDescription('Tenter de voler un membre')
    .addUserOption(o => o.setName('membre').setDescription('Membre à voler').setRequired(true)),

  async execute(interaction) {
    await interaction.deferReply();

    const target = interaction.options.getUser('membre');
    const config = await getConfig(interaction.guildId);
    const now    = Date.now();

    // Vérifications de base
    if (target.id === interaction.user.id) {
      return interaction.editReply({ content: '❌ Tu ne peux pas te voler toi-même !' });
    }
    if (target.bot) {
      return interaction.editReply({ content: '❌ Tu ne peux pas voler un bot !' });
    }

    const robberWallet = await getWallet(interaction.guildId, interaction.user.id);
    const targetWallet = await getWallet(interaction.guildId, target.id);

    // Vérifier cooldown rob (si pris en flag)
    if (robberWallet.robCooldown && robberWallet.robCooldown > new Date()) {
      const remaining = robberWallet.robCooldown.getTime() - now;
      return interaction.editReply({ content: `⛔ Tu as été pris en flagrant délit récemment ! Attends encore **${formatCooldown(remaining)}** avant de pouvoir revoler.` });
    }

    // Vérifier cooldown rob normal
    if (robberWallet.lastRob) {
      const remaining = robberWallet.lastRob.getTime() + config.work.cooldown - now;
      if (remaining > 0) {
        return interaction.editReply({ content: `⏳ Tu as déjà tenté de voler récemment. Attends encore **${formatCooldown(remaining)}**.` });
      }
    }

    // Vérifier que la cible a de l'argent
    if (targetWallet.balance <= 0) {
      return interaction.editReply({ content: `❌ <@${target.id}> n'a pas d'argent à voler !` });
    }

    // Mettre à jour le cooldown rob
    robberWallet.lastRob = new Date();
    await robberWallet.save();

    // Calculer le résultat
    const success = Math.random() * 100 < config.rob.successChance;

    if (success) {
      // Vol réussi — voler entre 10% et 40% du solde de la cible
      const percent   = Math.floor(Math.random() * 31) + 10;
      const stolen    = Math.floor(targetWallet.balance * (percent / 100));

      await removeMoney(interaction.guildId, target.id, stolen);
      await addMoney(interaction.guildId, interaction.user.id, stolen);

      const embed = new EmbedBuilder()
        .setColor(0x57F287)
        .setTitle('🦹 Vol réussi !')
        .setDescription(`Tu as réussi à voler <@${target.id}> sans te faire attraper !`)
        .addFields(
          { name: '💰 Montant volé',   value: formatMoney(stolen, config), inline: true },
          { name: '💳 Nouveau solde',  value: formatMoney(robberWallet.balance + stolen, config), inline: true },
        )
        .setThumbnail(interaction.user.displayAvatarURL())
        .setTimestamp();

      await interaction.editReply({ embeds: [embed] });

    } else {
      // Vol échoué — pénalité
      const penalty     = Math.floor(robberWallet.balance * (config.rob.lossMultiplier / 10));
      const actualLoss  = Math.min(penalty, robberWallet.balance);

      await removeMoney(interaction.guildId, interaction.user.id, actualLoss);

      // Appliquer le cooldown /work
      robberWallet.robCooldown = new Date(now + config.rob.workCooldown);
      await robberWallet.save();

      const embed = new EmbedBuilder()
        .setColor(0xFF6B6B)
        .setTitle('🚔 Pris en flagrant délit !')
        .setDescription(`Tu as été surpris en train de voler <@${target.id}> ! La police t'a sanctionné.`)
        .addFields(
          { name: '💸 Amende payée',    value: formatMoney(actualLoss, config), inline: true },
          { name: '💳 Nouveau solde',   value: formatMoney(Math.max(0, robberWallet.balance - actualLoss), config), inline: true },
          { name: '⛔ Work bloqué jusqu\'à', value: `<t:${Math.floor((now + config.rob.workCooldown) / 1000)}:R>`, inline: true },
        )
        .setThumbnail(interaction.user.displayAvatarURL())
        .setTimestamp();

      await interaction.editReply({ embeds: [embed] });
    }
  },
};