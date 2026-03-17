require("dotenv").config();

const { exec } = require("child_process");
const { abrirBrowser } = require("./src/browser");
const { analyzeEmail } = require("./src/deepseek");
const { checkSafety } = require("./src/safety");
const { getThread, markThread, isProcessed, loadMemory } = require("./src/memory");
const { startDashboard } = require("./src/dashboard");
const { state, addLog } = require("./src/state");
const {
  abrirInbox,
  voltarParaInbox,
  contarNaoLidos,
  abrirPrimeiroNaoLido,
  responderEmail
} = require("./src/gmail");

const CHECK_INTERVAL_MS = Number(process.env.CHECK_INTERVAL_MS || 5000);
const MAX_EMAILS_PER_CYCLE = Number(process.env.MAX_EMAILS_PER_CYCLE || 3);
const DASHBOARD_PORT = Number(process.env.DASHBOARD_PORT || 3001);
const AUTO_OPEN_DASHBOARD = String(process.env.AUTO_OPEN_DASHBOARD || "true").toLowerCase() === "true";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function abrirDashboardNoNavegador() {
  if (!AUTO_OPEN_DASHBOARD) return;

  const url = `http://localhost:${DASHBOARD_PORT}`;
  if (process.platform === "win32") {
    exec(`start ${url}`);
  } else if (process.platform === "darwin") {
    exec(`open ${url}`);
  } else {
    exec(`xdg-open ${url}`);
  }
}

async function processarCiclo(page) {
  state.cycles += 1;
  state.lastCheckAt = new Date().toISOString();
  state.lastAction = "Verificando inbox";

  const totalNaoLidos = await contarNaoLidos(page);

  if (!totalNaoLidos) {
    state.lastAction = "Nenhum e-mail não lido";
    addLog("Nenhum e-mail não lido");
    console.log(`[${new Date().toLocaleTimeString()}] Nenhum e-mail não lido.`);
    return;
  }

  const quantidade = Math.min(totalNaoLidos, MAX_EMAILS_PER_CYCLE);
  addLog(`Encontrados ${quantidade} e-mails não lidos`);
  console.log(`[${new Date().toLocaleTimeString()}] Encontrados ${quantidade} não lidos.`);

  let processados = 0;

  while (processados < quantidade) {
    try {
      const email = await abrirPrimeiroNaoLido(page);
      state.emailsSeen += 1;

      if (isProcessed(email.threadId)) {
        state.emailsSkipped += 1;
        state.lastAction = `Thread já processada: ${email.assunto}`;
        addLog("Thread já processada", { assunto: email.assunto });
        await voltarParaInbox(page);
        processados += 1;
        continue;
      }

      const threadMemory = getThread(email.threadId);
      const safety = checkSafety(email);

      if (safety.blocked) {
        state.emailsBlocked += 1;
        state.lastAction = `Bloqueado por segurança: ${email.assunto}`;
        addLog("Bloqueado por segurança", {
          assunto: email.assunto,
          reasons: safety.reasons
        });

        markThread(email.threadId, {
          subject: email.assunto,
          sender: email.remetente,
          blocked: true,
          lastDecision: "blocked",
          historyEntry: {
            action: "blocked",
            reasons: safety.reasons
          }
        });

        await voltarParaInbox(page);
        processados += 1;
        continue;
      }

      const analise = await analyzeEmail(email, threadMemory);

      addLog("Análise concluída", {
        assunto: email.assunto,
        analise
      });

      if (analise.tipo_remetente === "pessoa" && analise.deve_responder && analise.resposta) {
        await responderEmail(page, analise.resposta);

        state.emailsReplied += 1;
        state.lastAction = `Respondido: ${email.assunto}`;
        addLog("Resposta enviada", {
          assunto: email.assunto,
          resposta: analise.resposta
        });

        markThread(email.threadId, {
          subject: email.assunto,
          sender: email.remetente,
          blocked: false,
          lastDecision: "replied",
          lastReply: analise.resposta,
          historyEntry: {
            action: "replied",
            resumo: analise.resumo,
            motivo: analise.motivo,
            resposta: analise.resposta
          }
        });
      } else {
        state.emailsSkipped += 1;
        state.lastAction = `Ignorado: ${email.assunto}`;
        addLog("Não respondeu", {
          assunto: email.assunto,
          motivo: analise.motivo
        });

        markThread(email.threadId, {
          subject: email.assunto,
          sender: email.remetente,
          blocked: false,
          lastDecision: "skipped",
          historyEntry: {
            action: "skipped",
            resumo: analise.resumo,
            motivo: analise.motivo
          }
        });
      }

      await voltarParaInbox(page);
      processados += 1;
    } catch (error) {
      state.lastAction = `Erro: ${error.message}`;
      addLog("Erro ao processar e-mail", { error: error.message });
      console.error("Erro ao processar e-mail:", error.message);
      try {
        await voltarParaInbox(page);
      } catch (_) {}
      break;
    }
  }
}

(async () => {
  startDashboard(DASHBOARD_PORT, state, loadMemory);
  abrirDashboardNoNavegador();

  const { page } = await abrirBrowser();

  addLog("Assistente iniciado");
  console.log("Assistente iniciado. Dashboard ativo.");

  while (true) {
    try {
      await processarCiclo(page);
    } catch (error) {
      addLog("Erro no ciclo", { error: error.message });
      console.error("Erro no ciclo:", error.message);
      try {
        await voltarParaInbox(page);
      } catch (_) {}
    }

    await sleep(CHECK_INTERVAL_MS);
  }
})();
