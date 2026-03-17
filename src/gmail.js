async function aguardarListaEmails(page) {
  await page.waitForLoadState("domcontentloaded");
  await page.waitForTimeout(1500);

  await page.waitForFunction(() => {
    return document.querySelectorAll("tr.zA").length > 0;
  }, { timeout: 60000 });
}

async function abrirInbox(page) {
  try {
    await page.goto("https://mail.google.com/mail/u/0/#inbox", {
      waitUntil: "domcontentloaded",
      timeout: 60000
    });
  } catch (_) {
    // Gmail é SPA; se o goto não navegar como esperado, seguimos para o wait.
  }

  await aguardarListaEmails(page);
}

async function voltarParaInbox(page) {
  try {
    await page.goto("https://mail.google.com/mail/u/0/#inbox", {
      waitUntil: "domcontentloaded",
      timeout: 60000
    });
  } catch (_) {}

  try {
    await aguardarListaEmails(page);
    return;
  } catch (_) {}

  const caixaEntrada = page.locator('a[title*="Caixa de entrada"], a[aria-label*="Caixa de entrada"]').first();

  if (await caixaEntrada.count()) {
    await caixaEntrada.click().catch(() => null);
    await aguardarListaEmails(page);
    return;
  }

  await page.reload({ waitUntil: "domcontentloaded", timeout: 60000 });
  await aguardarListaEmails(page);
}

async function contarNaoLidos(page) {
  await abrirInbox(page);
  return await page.locator("tr.zA.zE").count();
}

async function abrirPrimeiroNaoLido(page) {
  await abrirInbox(page);

  const linha = page.locator("tr.zA.zE").first();
  await linha.waitFor({ timeout: 30000 });
  await linha.click();

  await page.waitForLoadState("domcontentloaded");
  await page.waitForTimeout(2000);

  const remetente = await page
    .locator("h3 span[email], .gD[email], .go span[email]")
    .first()
    .innerText()
    .catch(() => "Remetente não identificado");

  const assunto = await page
    .locator("h2")
    .first()
    .innerText()
    .catch(() => "Sem assunto");

  const corpoLocator = page.locator("div.a3s").first();
  let corpo = "";

  if (await corpoLocator.count()) {
    corpo = await corpoLocator.innerText().catch(() => "");
    corpo = corpo.replace(/\s+/g, " ").trim().slice(0, 4000);
  }

  const url = page.url();
  const match = url.match(/[#&]inbox\/([^/?]+)/);
  const threadId = match ? match[1] : `${Date.now()}-${Math.random()}`;

  return {
    threadId,
    remetente,
    assunto,
    corpo,
    url
  };
}

async function responderEmail(page, resposta) {
  const botaoResponder = page
    .locator('span[role="link"]:has-text("Responder"), div[role="button"]:has-text("Responder")')
    .first();

  await botaoResponder.click();
  await page.waitForTimeout(1200);

  const caixaResposta = page
    .locator('div[aria-label^="Corpo da mensagem"], div[role="textbox"][aria-label*="mensagem"]')
    .last();

  await caixaResposta.waitFor({ timeout: 30000 });
  await caixaResposta.click();
  await caixaResposta.fill(resposta);

  const botaoEnviar = page
    .locator('div[role="button"][data-tooltip^="Enviar"], div[role="button"][aria-label^="Enviar"]')
    .last();

  await botaoEnviar.click();
  await page.waitForTimeout(3000);
}

module.exports = {
  abrirInbox,
  voltarParaInbox,
  contarNaoLidos,
  abrirPrimeiroNaoLido,
  responderEmail
};
