const { logVoiceState } = require('../utils/logging');
module.exports = { name: 'voiceStateUpdate', async execute(oldState, newState) { await logVoiceState(oldState, newState); } };