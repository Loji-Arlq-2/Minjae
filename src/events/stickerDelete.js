const { logStickerDelete } = require('../utils/logging');
module.exports = { name: 'stickerDelete', async execute(sticker) { await logStickerDelete(sticker); } };