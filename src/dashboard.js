const express = require("express");

function getLatestReplied(memory, limit = 5) {
  return Object.entries(memory)
    .map(([threadId, item]) => ({ threadId, ...item }))
    .filter((item) => item.lastDecision === "replied" && item.lastReply)
    .sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0))
    .slice(0, limit)
    .map((item) => ({
      threadId: item.threadId,
      updatedAt: item.updatedAt,
      subject: item.subject || "Sem assunto",
      sender: item.sender || "Remetente não identificado",
      reply: item.lastReply || "",
      summary:
        item.history
          ?.slice()
          .reverse()
          .find((entry) => entry.action === "replied")?.resumo || ""
    }));
}

function startDashboard(port, state, loadMemory) {
  const app = express();

  app.get("/api/state", (req, res) => {
    const memory = loadMemory();
    res.json({
      state,
      latestLogs: state.logs.slice(0, 20),
      latestReplied: getLatestReplied(memory, 5)
    });
  });

  app.get("/", (req, res) => {
    res.send(`
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Painel Assistente Gmail</title>
  <style>
    :root {
      --bg: #0b1220;
      --panel: #111a2e;
      --panel-2: #16213a;
      --border: #233252;
      --text: #edf2ff;
      --muted: #98a7c7;
      --accent: #6ea8fe;
      --accent-2: #8ef0c0;
      --shadow: 0 16px 40px rgba(0,0,0,0.25);
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: Inter, Arial, sans-serif;
      background: linear-gradient(180deg, #08111f 0%, #0d1526 100%);
      color: var(--text);
    }
    .wrap { max-width: 1280px; margin: 0 auto; padding: 28px; }
    .hero { display: flex; justify-content: space-between; align-items: center; gap: 16px; margin-bottom: 24px; }
    .title h1 { margin: 0 0 6px; font-size: 30px; font-weight: 800; }
    .title p { margin: 0; color: var(--muted); font-size: 14px; }
    .status-chip {
      padding: 10px 14px; border-radius: 999px; background: rgba(142, 240, 192, 0.12);
      color: var(--accent-2); border: 1px solid rgba(142, 240, 192, 0.25); font-size: 13px; white-space: nowrap;
    }
    .grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 16px; margin-bottom: 20px; }
    .card, .button-card {
      background: linear-gradient(180deg, var(--panel) 0%, var(--panel-2) 100%);
      border: 1px solid var(--border); border-radius: 18px; padding: 18px; box-shadow: var(--shadow);
    }
    .metric-label { color: var(--muted); font-size: 13px; margin-bottom: 10px; }
    .metric-value { font-size: 30px; font-weight: 800; line-height: 1; margin-bottom: 8px; }
    .metric-sub { font-size: 12px; color: var(--muted); }
    .button-card {
      cursor: pointer; transition: transform .15s ease, border-color .15s ease, background .15s ease;
      text-align: left; width: 100%; color: inherit;
    }
    .button-card:hover { transform: translateY(-2px); border-color: #395189; }
    .button-card.active { border-color: var(--accent); background: linear-gradient(180deg, #152544 0%, #1b2f57 100%); }
    .actions { display: flex; gap: 16px; margin-bottom: 20px; flex-wrap: wrap; }
    .actions .button-card { max-width: 320px; }
    .section { display: none; margin-top: 8px; }
    .section.visible { display: block; }
    .section-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; }
    .section-header h2 { margin: 0; font-size: 20px; }
    .section-header p { margin: 0; color: var(--muted); font-size: 13px; }
    .mail-list { display: grid; gap: 12px; }
    .mail-item { background: rgba(255,255,255,0.03); border: 1px solid var(--border); border-radius: 16px; padding: 16px; }
    .mail-top { display: flex; justify-content: space-between; gap: 16px; margin-bottom: 10px; align-items: start; }
    .mail-subject { font-size: 17px; font-weight: 700; margin: 0 0 6px; }
    .mail-sender { font-size: 13px; color: var(--muted); margin: 0; }
    .mail-time { font-size: 12px; color: var(--muted); white-space: nowrap; }
    .reply-box { margin-top: 12px; background: rgba(110, 168, 254, 0.08); border: 1px solid rgba(110, 168, 254, 0.18); border-radius: 14px; padding: 14px; }
    .reply-box-title { font-size: 12px; color: #b8d1ff; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 8px; font-weight: 700; }
    .reply-box p, .summary-box p { margin: 0; white-space: pre-wrap; line-height: 1.5; }
    .summary-box { margin-top: 10px; background: rgba(142, 240, 192, 0.08); border: 1px solid rgba(142, 240, 192, 0.18); border-radius: 14px; padding: 14px; }
    .log-item { background: rgba(255,255,255,0.03); border: 1px solid var(--border); border-radius: 16px; padding: 14px 16px; }
    .log-row { display: flex; justify-content: space-between; gap: 20px; align-items: start; }
    .log-message { font-weight: 700; margin-bottom: 6px; }
    .log-meta { color: var(--muted); font-size: 13px; white-space: pre-wrap; word-break: break-word; }
    .empty { padding: 18px; border-radius: 14px; background: rgba(255,255,255,0.03); color: var(--muted); border: 1px dashed var(--border); }
    @media (max-width: 1100px) { .grid { grid-template-columns: repeat(2, 1fr); } }
    @media (max-width: 700px) {
      .wrap { padding: 18px; }
      .grid { grid-template-columns: 1fr; }
      .hero, .mail-top, .log-row, .section-header { flex-direction: column; align-items: stretch; }
      .actions .button-card { max-width: none; }
    }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="hero">
      <div class="title">
        <h1>Painel do Assistente Gmail</h1>
        <p>Acompanhe a atividade do seu assistente em tempo real.</p>
      </div>
      <div class="status-chip" id="statusChip">Carregando status...</div>
    </div>

    <div class="grid" id="metrics"></div>

    <div class="actions">
      <button class="button-card" id="btnReplied" onclick="toggleSection('replied')">
        <div class="metric-label">E-mails respondidos</div>
        <div class="metric-value" id="emailsRepliedValue">0</div>
        <div class="metric-sub">Clique para ver os últimos 5 respondidos</div>
      </button>

      <button class="button-card" id="btnLogs" onclick="toggleSection('logs')">
        <div class="metric-label">Logs recentes</div>
        <div class="metric-value" id="logsCountValue">0</div>
        <div class="metric-sub">Clique para ver os últimos logs</div>
      </button>
    </div>

    <section class="section" id="sectionReplied">
      <div class="section-header">
        <h2>Últimos e-mails respondidos</h2>
        <p>Exibe os 5 mais recentes, com resposta enviada.</p>
      </div>
      <div class="mail-list" id="repliedList"></div>
    </section>

    <section class="section" id="sectionLogs">
      <div class="section-header">
        <h2>Últimos logs</h2>
        <p>Eventos mais recentes processados pelo assistente.</p>
      </div>
      <div class="mail-list" id="logsList"></div>
    </section>
  </div>

  <script>
    let currentSection = null;

    function formatDate(value) {
      if (!value) return '-';
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) return value;
      return date.toLocaleString('pt-BR');
    }

    function escapeHtml(str) {
      return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\"/g, '&quot;')
        .replace(/'/g, '&#039;');
    }

    function toggleSection(name) {
      const sections = {
        replied: document.getElementById('sectionReplied'),
        logs: document.getElementById('sectionLogs')
      };
      const buttons = {
        replied: document.getElementById('btnReplied'),
        logs: document.getElementById('btnLogs')
      };

      if (currentSection === name) {
        sections[name].classList.remove('visible');
        buttons[name].classList.remove('active');
        currentSection = null;
        return;
      }

      Object.values(sections).forEach(section => section.classList.remove('visible'));
      Object.values(buttons).forEach(button => button.classList.remove('active'));

      sections[name].classList.add('visible');
      buttons[name].classList.add('active');
      currentSection = name;
    }

    function renderMetrics(state) {
      const cards = [
        ['Ciclos', state.cycles, 'Total de verificações realizadas'],
        ['E-mails vistos', state.emailsSeen, 'Mensagens abertas pelo assistente'],
        ['Bloqueados', state.emailsBlocked, 'Barrados pelas regras de segurança'],
        ['Ignorados', state.emailsSkipped, 'Lidos, mas sem resposta automática'],
        ['Última ação', escapeHtml(state.lastAction || '-'), 'Situação mais recente'],
        ['Última checagem', formatDate(state.lastCheckAt), 'Momento da última varredura']
      ];

      let html = '';
      cards.forEach(function(card) {
        const label = card[0];
        const value = card[1];
        const sub = card[2];
        const size = (label === 'Última ação' || label === 'Última checagem') ? '18px' : '30px';
        html += '<div class="card">' +
          '<div class="metric-label">' + label + '</div>' +
          '<div class="metric-value" style="font-size:' + size + '">' + value + '</div>' +
          '<div class="metric-sub">' + sub + '</div>' +
        '</div>';
      });
      document.getElementById('metrics').innerHTML = html;
    }

    function renderLogs(logs) {
      const container = document.getElementById('logsList');
      document.getElementById('logsCountValue').textContent = logs.length;

      if (!logs.length) {
        container.innerHTML = '<div class="empty">Nenhum log recente encontrado.</div>';
        return;
      }

      let html = '';
      logs.forEach(function(log) {
        const details = Object.assign({}, log);
        delete details.at;
        delete details.message;

        const detailsText = Object.keys(details).length
          ? escapeHtml(JSON.stringify(details, null, 2))
          : 'Sem detalhes adicionais.';

        html += '<div class="log-item">' +
          '<div class="log-row">' +
            '<div>' +
              '<div class="log-message">' + escapeHtml(log.message || 'Log') + '</div>' +
              '<div class="log-meta">' + detailsText + '</div>' +
            '</div>' +
            '<div class="mail-time">' + formatDate(log.at) + '</div>' +
          '</div>' +
        '</div>';
      });
      container.innerHTML = html;
    }

    function renderReplied(items, totalReplied) {
      const container = document.getElementById('repliedList');
      document.getElementById('emailsRepliedValue').textContent = totalReplied;

      if (!items.length) {
        container.innerHTML = '<div class="empty">Nenhum e-mail respondido ainda.</div>';
        return;
      }

      let html = '';
      items.forEach(function(item) {
        html += '<article class="mail-item">' +
          '<div class="mail-top">' +
            '<div>' +
              '<h3 class="mail-subject">' + escapeHtml(item.subject) + '</h3>' +
              '<p class="mail-sender">De: ' + escapeHtml(item.sender) + '</p>' +
            '</div>' +
            '<div class="mail-time">' + formatDate(item.updatedAt) + '</div>' +
          '</div>';

        if (item.summary) {
          html += '<div class="summary-box">' +
            '<p><strong>Resumo interpretado:</strong> ' + escapeHtml(item.summary) + '</p>' +
          '</div>';
        }

        html += '<div class="reply-box">' +
          '<div class="reply-box-title">Resposta enviada</div>' +
          '<p>' + escapeHtml(item.reply) + '</p>' +
        '</div>' +
        '</article>';
      });
      container.innerHTML = html;
    }

    async function load() {
      const res = await fetch('/api/state');
      const data = await res.json();
      const state = data.state;

      document.getElementById('statusChip').textContent = state.running
        ? 'Assistente em execução'
        : 'Assistente pausado';

      renderMetrics(state);
      renderLogs(data.latestLogs || []);
      renderReplied(data.latestReplied || [], state.emailsReplied || 0);
    }

    load();
    setInterval(load, 3000);
  </script>
</body>
</html>
    `);
  });

  app.listen(port, () => {
    console.log(`Dashboard em http://localhost:${port}`);
  });
}

module.exports = { startDashboard };
