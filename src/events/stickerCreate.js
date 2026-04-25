const { logStickerCreate } = require('../utils/logging');
module.exports = { name: 'stickerCreate', async execute(sticker) { await logStickerCreate(sticker); } };