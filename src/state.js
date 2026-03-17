const state = {
  running: true,
  startedAt: new Date().toISOString(),
  lastCheckAt: null,
  lastAction: "Inicializando",
  cycles: 0,
  emailsSeen: 0,
  emailsReplied: 0,
  emailsBlocked: 0,
  emailsSkipped: 0,
  logs: []
};

function addLog(message, extra = {}) {
  const entry = {
    at: new Date().toISOString(),
    message,
    ...extra
  };

  state.logs.unshift(entry);

  if (state.logs.length > 200) {
    state.logs.pop();
  }
}

module.exports = {
  state,
  addLog
};
