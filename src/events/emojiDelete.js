const { logEmojiDelete } = require('../utils/logging');
module.exports = { name: 'emojiDelete', async execute(emoji) { await logEmojiDelete(emoji); } };