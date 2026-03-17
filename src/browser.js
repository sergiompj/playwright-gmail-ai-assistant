const { chromium } = require("playwright");

async function abrirBrowser() {
  const context = await chromium.launchPersistentContext(
    "C:\\chrome-playwright-gmail",
    {
      headless: false,
      channel: "chrome",
      args: [
        "--start-maximized",
        "--disable-blink-features=AutomationControlled"
      ]
    }
  );

  let page = context.pages()[0];
  if (!page) {
    page = await context.newPage();
  }

  await page.addInitScript(() => {
    Object.defineProperty(navigator, "webdriver", {
      get: () => undefined
    });
  });

  return { context, page };
}

module.exports = { abrirBrowser };
