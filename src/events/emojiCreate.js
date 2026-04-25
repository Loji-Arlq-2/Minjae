const { logEmojiCreate } = require('../utils/logging');
module.exports = { name: 'emojiCreate', async execute(emoji) { await logEmojiCreate(emoji); } };