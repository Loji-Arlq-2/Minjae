const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { getConfig, getWallet, formatMoney, addMoney, removeMoney } = require('../../utils/economy');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('casino')
    .setDescription('Jouer au casino')
    .addSubcommand(sub => sub
      .setName('blackjack')
      .setDescription('Jouer au blackjack')
      .addIntegerOption(o => o.setName('mise').setDescription('Montant à miser').setRequired(true).setMinValue(1))
    )
    .addSubcommand(sub => sub
      .setName('slots')
      .setDescription('Jouer aux machines à sous')
      .addIntegerOption(o => o.setName('mise').setDescription('Montant à miser').setRequired(true).setMinValue(1))
    )
    .addSubcommand(sub => sub
      .setName('coinflip')
      .setDescription('Pile ou face')
      .addIntegerOption(o => o.setName('mise').setDescription('Montant à miser').setRequired(true).setMinValue(1))
      .addStringOption(o => o.setName('choix').setDescription('Pile ou Face').setRequired(true)
        .addChoices(
          { name: '🪙 Pile', value: 'pile' },
          { name: '🎯 Face', value: 'face' },
        ))
    )
    .addSubcommand(sub => sub
      .setName('roulette')
      .setDescription('Jouer à la roulette')
      .addIntegerOption(o => o.setName('mise').setDescription('Montant à miser').setRequired(true).setMinValue(1))
      .addStringOption(o => o.setName('choix').setDescription('Rouge, Noir ou un numéro (0-36)').setRequired(true))
    ),

  async execute(interaction) {
    const sub    = interaction.options.getSubcommand();
    const mise   = interaction.options.getInteger('mise');
    const config = await getConfig(interaction.guildId);
    const wallet = await getWallet(interaction.guildId, interaction.user.id);

    await interaction.deferReply();

    if (wallet.balance < mise) {
      return interaction.editReply({ content: `❌ Solde insuffisant ! Tu as ${formatMoney(wallet.balance, config)} mais tu mises ${formatMoney(mise, config)}.` });
    }

    // ── COINFLIP ──
    if (sub === 'coinflip') {
      const choix     = interaction.options.getString('choix');
      const resultat  = Math.random() < 0.5 ? 'pile' : 'face';
      const win       = choix === resultat;

      if (win) {
        await addMoney(interaction.guildId, interaction.user.id, mise);
      } else {
        await removeMoney(interaction.guildId, interaction.user.id, mise);
      }

      const newBalance = wallet.balance + (win ? mise : -mise);

      const embed = new EmbedBuilder()
        .setColor(win ? 0x57F287 : 0xFF6B6B)
        .setTitle(`🪙 Pile ou Face — ${win ? 'Gagné !' : 'Perdu !'}`)
        .setDescription(`La pièce est tombée sur **${resultat === 'pile' ? '🪙 Pile' : '🎯 Face'}** !`)
        .addFields(
          { name: 'Ton choix',    value: choix === 'pile' ? '🪙 Pile' : '🎯 Face', inline: true },
          { name: 'Résultat',     value: resultat === 'pile' ? '🪙 Pile' : '🎯 Face', inline: true },
          { name: win ? '🎉 Gain' : '💸 Perte', value: formatMoney(mise, config), inline: true },
          { name: '💰 Nouveau solde', value: formatMoney(Math.max(0, newBalance), config), inline: true },
        )
        .setTimestamp();

      return interaction.editReply({ embeds: [embed] });
    }

    // ── SLOTS ──
    if (sub === 'slots') {
      const symbols  = ['🍒', '🍋', '🍊', '🍇', '⭐', '💎', '7️⃣'];
      const reels    = [
        symbols[Math.floor(Math.random() * symbols.length)],
        symbols[Math.floor(Math.random() * symbols.length)],
        symbols[Math.floor(Math.random() * symbols.length)],
      ];

      let multiplier = 0;
      let resultText = '';

      if (reels[0] === reels[1] && reels[1] === reels[2]) {
        if (reels[0] === '💎')      { multiplier = 10; resultText = '💎 JACKPOT DIAMANT ! x10'; }
        else if (reels[0] === '7️⃣') { multiplier = 7;  resultText = '7️⃣ TRIPLE 7 ! x7'; }
        else if (reels[0] === '⭐') { multiplier = 5;  resultText = '⭐ TRIPLE ÉTOILE ! x5'; }
        else                         { multiplier = 3;  resultText = '🎰 TRIPLE ! x3'; }
      } else if (reels[0] === reels[1] || reels[1] === reels[2] || reels[0] === reels[2]) {
        multiplier = 1.5;
        resultText = 'Paire ! x1.5';
      } else {
        multiplier = 0;
        resultText = 'Aucune combinaison...';
      }

      const gain = multiplier > 0 ? Math.floor(mise * multiplier) : 0;
      const loss = multiplier > 0 ? 0 : mise;

      if (gain > 0) {
        await addMoney(interaction.guildId, interaction.user.id, gain - mise);
      } else {
        await removeMoney(interaction.guildId, interaction.user.id, mise);
      }

      const newBalance = wallet.balance + (gain > 0 ? gain - mise : -mise);

      const embed = new EmbedBuilder()
        .setColor(multiplier > 0 ? 0xFFD700 : 0xFF6B6B)
        .setTitle('🎰 Machine à Sous')
        .setDescription(`\`\`\`\n[ ${reels.join(' | ')} ]\n\`\`\`\n**${resultText}**`)
        .addFields(
          { name: 'Mise',     value: formatMoney(mise, config), inline: true },
          { name: multiplier > 0 ? '🎉 Gain' : '💸 Perte', value: formatMoney(multiplier > 0 ? gain : mise, config), inline: true },
          { name: '💰 Nouveau solde', value: formatMoney(Math.max(0, newBalance), config), inline: true },
        )
        .setTimestamp();

      return interaction.editReply({ embeds: [embed] });
    }

    // ── ROULETTE ──
    if (sub === 'roulette') {
      const choix    = interaction.options.getString('choix').toLowerCase();
      const numero   = Math.floor(Math.random() * 37); // 0-36
      const rouges   = [1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36];
      const couleur  = numero === 0 ? 'vert' : rouges.includes(numero) ? 'rouge' : 'noir';

      let win        = false;
      let multiplier = 0;

      if (choix === 'rouge' || choix === 'noir') {
        win        = choix === couleur;
        multiplier = 2;
      } else if (!isNaN(parseInt(choix))) {
        const numChoix = parseInt(choix);
        win        = numChoix === numero;
        multiplier = 36;
      } else {
        return interaction.editReply({ content: '❌ Choix invalide ! Tape `rouge`, `noir` ou un numéro entre 0 et 36.' });
      }

      if (win) {
        await addMoney(interaction.guildId, interaction.user.id, mise * multiplier - mise);
      } else {
        await removeMoney(interaction.guildId, interaction.user.id, mise);
      }

      const newBalance = wallet.balance + (win ? mise * multiplier - mise : -mise);
      const couleurEmoji = { rouge: '🔴', noir: '⚫', vert: '🟢' };

      const embed = new EmbedBuilder()
        .setColor(win ? 0x57F287 : 0xFF6B6B)
        .setTitle(`🎡 Roulette — ${win ? 'Gagné !' : 'Perdu !'}`)
        .setDescription(`La bille s'est arrêtée sur **${couleurEmoji[couleur]} ${numero}** !`)
        .addFields(
          { name: 'Ton choix',   value: choix, inline: true },
          { name: 'Résultat',    value: `${couleurEmoji[couleur]} ${numero}`, inline: true },
          { name: win ? `🎉 Gain (x${multiplier})` : '💸 Perte', value: formatMoney(win ? mise * multiplier : mise, config), inline: true },
          { name: '💰 Nouveau solde', value: formatMoney(Math.max(0, newBalance), config), inline: true },
        )
        .setTimestamp();

      return interaction.editReply({ embeds: [embed] });
    }

    // ── BLACKJACK ──
    if (sub === 'blackjack') {
      const deck   = [];
      const suits  = ['♠', '♥', '♦', '♣'];
      const values = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

      for (const suit of suits) {
        for (const value of values) {
          deck.push({ suit, value });
        }
      }

      function shuffle(arr) {
        for (let i = arr.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
      }

      function cardValue(card) {
        if (['J', 'Q', 'K'].includes(card.value)) return 10;
        if (card.value === 'A') return 11;
        return parseInt(card.value);
      }

      function handValue(hand) {
        let total = hand.reduce((sum, card) => sum + cardValue(card), 0);
        let aces  = hand.filter(c => c.value === 'A').length;
        while (total > 21 && aces > 0) { total -= 10; aces--; }
        return total;
      }

      function formatHand(hand) {
        return hand.map(c => `\`${c.value}${c.suit}\``).join(' ');
      }

      shuffle(deck);
      const playerHand  = [deck.pop(), deck.pop()];
      const dealerHand  = [deck.pop(), deck.pop()];

      const playerTotal = handValue(playerHand);
      const dealerTotal = handValue(dealerHand);

      // Blackjack naturel
      if (playerTotal === 21) {
        const gain = Math.floor(mise * 1.5);
        await addMoney(interaction.guildId, interaction.user.id, gain);
        const newBalance = wallet.balance + gain;

        const embed = new EmbedBuilder()
          .setColor(0xFFD700)
          .setTitle('🃏 Blackjack — BLACKJACK NATUREL ! 🎉')
          .addFields(
            { name: '🃏 Ta main',      value: `${formatHand(playerHand)} (${playerTotal})` },
            { name: '🎰 Main croupier',value: `${formatHand(dealerHand)} (${dealerTotal})` },
            { name: '🎉 Gain (x1.5)', value: formatMoney(gain, config), inline: true },
            { name: '💰 Nouveau solde',value: formatMoney(newBalance, config), inline: true },
          )
          .setTimestamp();

        return interaction.editReply({ embeds: [embed] });
      }

      // Simulation du croupier
      while (handValue(dealerHand) < 17) dealerHand.push(deck.pop());

      const finalPlayer = handValue(playerHand);
      const finalDealer = handValue(dealerHand);

      let win        = false;
      let draw       = false;
      let resultText = '';

      if (finalPlayer > 21)                           { resultText = 'Bust ! Tu dépasses 21.'; }
      else if (finalDealer > 21)                      { win = true; resultText = 'Le croupier bust ! Tu gagnes !'; }
      else if (finalPlayer > finalDealer)             { win = true; resultText = 'Tu as une meilleure main !'; }
      else if (finalPlayer === finalDealer)           { draw = true; resultText = 'Égalité !'; }
      else                                            { resultText = 'Le croupier gagne.'; }

      if (win)       await addMoney(interaction.guildId, interaction.user.id, mise);
      else if (!draw) await removeMoney(interaction.guildId, interaction.user.id, mise);

      const newBalance = wallet.balance + (win ? mise : draw ? 0 : -mise);

      const embed = new EmbedBuilder()
        .setColor(win ? 0x57F287 : draw ? 0xFFA500 : 0xFF6B6B)
        .setTitle(`🃏 Blackjack — ${win ? 'Gagné !' : draw ? 'Égalité !' : 'Perdu !'}`)
        .setDescription(resultText)
        .addFields(
          { name: '🃏 Ta main',       value: `${formatHand(playerHand)} **(${finalPlayer})**` },
          { name: '🎰 Main croupier', value: `${formatHand(dealerHand)} **(${finalDealer})**` },
          { name: win ? '🎉 Gain' : draw ? '↩️ Remboursé' : '💸 Perte', value: formatMoney(mise, config), inline: true },
          { name: '💰 Nouveau solde', value: formatMoney(Math.max(0, newBalance), config), inline: true },
        )
        .setTimestamp();

      return interaction.editReply({ embeds: [embed] });
    }
  },
};