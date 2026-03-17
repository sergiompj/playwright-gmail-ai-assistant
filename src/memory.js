const fs = require("fs");
const path = require("path");

const FILE_PATH = path.join(process.cwd(), "processed-threads.json");

function loadMemory() {
  if (!fs.existsSync(FILE_PATH)) return {};
  try {
    return JSON.parse(fs.readFileSync(FILE_PATH, "utf-8"));
  } catch {
    return {};
  }
}

function saveMemory(data) {
  fs.writeFileSync(FILE_PATH, JSON.stringify(data, null, 2), "utf-8");
}

function getThread(threadId) {
  const data = loadMemory();
  return data[threadId] || null;
}

function isProcessed(threadId) {
  return !!getThread(threadId);
}

function markThread(threadId, payload) {
  const data = loadMemory();

  const existing = data[threadId] || {
    history: []
  };

  existing.updatedAt = new Date().toISOString();
  existing.subject = payload.subject || existing.subject || "";
  existing.sender = payload.sender || existing.sender || "";
  existing.lastDecision = payload.lastDecision || existing.lastDecision || "";
  existing.lastReply = payload.lastReply || existing.lastReply || "";
  existing.blocked = payload.blocked ?? existing.blocked ?? false;

  if (payload.historyEntry) {
    existing.history.push({
      at: new Date().toISOString(),
      ...payload.historyEntry
    });
  }

  data[threadId] = existing;
  saveMemory(data);
}

module.exports = {
  loadMemory,
  saveMemory,
  getThread,
  isProcessed,
  markThread
};
