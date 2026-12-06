import { test, expect } from "@playwright/test";

function attachRuntimeErrorCollector(page) {
  const errors = [];
  page.on("pageerror", (err) => {
    errors.push(`pageerror: ${err.message}`);
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      errors.push(`console.error: ${msg.text()}`);
    }
  });
  return errors;
}

async function openCleanDashboard(page) {
  await page.goto("/");
  await page.evaluate(async () => {
    window.localStorage.clear();
    if (window.indexedDB) {
      await new Promise((resolve) => {
        const req = window.indexedDB.deleteDatabase("mycontrol_db");
        req.onsuccess = resolve;
        req.onerror = resolve;
        req.onblocked = resolve;
      });
    }
  });
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Bem-vindo ao MyControl" })
  ).toBeVisible();
}

async function loadDemoFromWelcome(page) {
  await page.getByRole("button", { name: "Carregar Dados de Exemplo" }).click();
  await expect(page.getByText("Saldo do Período")).toBeVisible();
}

test.describe("MyControl E2E", () => {
  test("1. Onboarding, Dados de Exemplo e persistência do Tema Escuro/Claro", async ({
    page,
  }) => {
    const errors = attachRuntimeErrorCollector(page);
    await openCleanDashboard(page);
    await loadDemoFromWelcome(page);

    await expect(page.getByText("Total de Entradas")).toBeVisible();
    await expect(page.getByText("Total de Saídas")).toBeVisible();

    const initialIsDark = await page.evaluate(() =>
      document.documentElement.classList.contains("dark")
    );

    const themeButton = page.locator("aside").getByRole("button", {
      name: initialIsDark ? "Modo Escuro" : "Modo Claro",
    });
    await themeButton.click();

    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.classList.contains("dark"))
      )
      .toBe(!initialIsDark);

    await page.reload();
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.classList.contains("dark"))
      )
      .toBe(!initialIsDark);

    expect(errors).toEqual([]);
  });

  test("2. Gráficos interativos (Barras vs Saldo Mensal, Donut e Top 5 Despesas)", async ({
    page,
  }) => {
    const errors = attachRuntimeErrorCollector(page);
    await openCleanDashboard(page);
    await loadDemoFromWelcome(page);

    await expect(
      page.getByRole("img", {
        name: /Gráfico de evolução mensal de entradas/,
      })
    ).toBeVisible();

    await page.getByRole("button", { name: "Saldo Mensal" }).click();
    await expect(
      page.getByRole("img", {
        name: "Gráfico de evolução mensal do saldo líquido",
      })
    ).toBeVisible();

    await page.getByRole("button", { name: "Barras" }).click();
    await expect(
      page.getByRole("img", {
        name: /Gráfico de evolução mensal de entradas/,
      })
    ).toBeVisible();

    await expect(
      page.getByRole("img", {
        name: "Gráfico de rosca da distribuição de gastos por categoria",
      })
    ).toBeVisible();

    await expect(
      page.getByRole("heading", { name: "Top 5 Maiores Despesas do Período" })
    ).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("3. Isolamento Multi-Perfil e zero estouro horizontal com descrição Pix longa", async ({
    page,
  }) => {
    const errors = attachRuntimeErrorCollector(page);
    await openCleanDashboard(page);
    await loadDemoFromWelcome(page);

    await page
      .locator("aside")
      .getByRole("button", { name: "Gerenciar", exact: true })
      .click();

    const createProfileForm = page
      .locator("form")
      .filter({ hasText: "Criar novo perfil isolado" });
    await createProfileForm
      .getByPlaceholder("Ex: Minhas Finanças, Conta da Mãe, Casal...")
      .fill("Dé");
    await createProfileForm
      .getByRole("button", { name: "Finanças Pessoais" })
      .click();
    await createProfileForm
      .getByRole("button", { name: "Criar e Abrir Perfil" })
      .click();

    // Novo perfil começa isolado (tela de boas-vindas sem dados do perfil principal)
    await expect(
      page.getByRole("heading", { name: "Bem-vindo ao MyControl" })
    ).toBeVisible();

    // Cria lançamento manual com descrição Pix extensa
    await page.getByRole("button", { name: "Lançamento", exact: true }).click();

    const longPixDesc =
      "Transferência enviada pelo Pix - COMERCIO E SERVICOS MUITO LONGO LTDA - 00.111.222/0001-33 - NU PAGAMENTOS S.A. INSTITUICAO DE PAGAMENTO AGENCIA 0001 CONTA 98765432-1";

    const manualForm = page
      .locator("form")
      .filter({ hasText: "Novo Lançamento Manual" });
    await manualForm.getByPlaceholder("0,00").fill("350");
    await manualForm.getByPlaceholder(/Ex: Supermercado/i).fill(longPixDesc);
    await manualForm
      .getByRole("button", { name: "Adicionar Lançamento" })
      .click();

    await expect(
      page.getByRole("heading", { name: "Top 5 Maiores Despesas do Período" })
    ).toBeVisible();
    await expect(page.getByText(longPixDesc).first()).toBeVisible();

    for (const vp of [
      { width: 1366, height: 768 },
      { width: 1280, height: 720 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(vp);
      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth);

      const importBtnBox = await page
        .getByRole("button", { name: "Importar OFX / CSV" })
        .boundingBox();
      expect(importBtnBox).not.toBeNull();
      expect(importBtnBox.x + importBtnBox.width).toBeLessThanOrEqual(
        vp.width
      );
    }

    // Volta para o perfil principal e confirma que o lançamento de "Dé" não vazou
    await page
      .locator("aside")
      .getByLabel("Selecionar perfil")
      .selectOption("profile-default");
    await expect(page.getByText("Saldo do Período")).toBeVisible();
    await expect(
      page.getByText("COMERCIO E SERVICOS MUITO LONGO LTDA")
    ).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test("4. Extrato: filtros rápidos, filtros avançados e Limpar filtros", async ({
    page,
  }) => {
    const errors = attachRuntimeErrorCollector(page);
    await openCleanDashboard(page);
    await loadDemoFromWelcome(page);

    await page
      .locator("aside nav")
      .getByRole("button", { name: "Extrato" })
      .click();

    const countBanner = page.getByText(/\d+ lançamentos? encontrados?/);
    await expect(countBanner).toBeVisible();
    const initialText = await countBanner.innerText();
    const initialCount = Number.parseInt(initialText, 10);
    expect(initialCount).toBeGreaterThan(2);

    const manuaisChip = page.getByRole("button", { name: /Manuais/ });
    await manuaisChip.click();
    const manualCount = Number.parseInt(await countBanner.innerText(), 10);
    expect(manualCount).toBeGreaterThanOrEqual(1);
    expect(manualCount).toBeLessThan(initialCount);

    await manuaisChip.click();
    await expect(countBanner).toHaveText(initialText);

    await page.getByRole("button", { name: /Mais filtros/ }).click();
    await page.getByLabel("Valor mínimo (R$)").fill("500");

    const minValCount = Number.parseInt(await countBanner.innerText(), 10);
    expect(minValCount).toBeGreaterThanOrEqual(1);
    expect(minValCount).toBeLessThan(initialCount);

    await page.getByRole("button", { name: "Limpar filtros" }).click();
    await expect(countBanner).toHaveText(initialText);

    expect(errors).toEqual([]);
  });

  test("5. Planejamento: Orçamentos e criação de Conta a Pagar", async ({
    page,
  }) => {
    const errors = attachRuntimeErrorCollector(page);
    await openCleanDashboard(page);
    await loadDemoFromWelcome(page);

    await page
      .locator("aside nav")
      .getByRole("button", { name: "Planejamento" })
      .click();

    await expect(
      page.getByRole("heading", { name: /Orçamento Mensal por Categoria/ })
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /Contas a Pagar & Recorrentes/ })
    ).toBeVisible();

    await page.getByRole("button", { name: "Nova Conta Fixa" }).click();
    const billForm = page
      .locator("form")
      .filter({ hasText: "Nova Conta a Pagar / Recorrente" });
    await billForm
      .getByPlaceholder("Ex: Internet Fibra, Aluguel, Energia...")
      .fill("Academia Teste E2E");
    await billForm.getByPlaceholder("120,00").fill("99.90");
    await billForm.getByRole("button", { name: "Salvar Conta" }).click();

    await expect(
      page.getByText("Academia Teste E2E", { exact: true })
    ).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("6. PWA: Web Manifest, ícones PNG, persistência IndexedDB e recarga real Offline", async ({
    page,
    context,
    request,
  }) => {
    const errors = attachRuntimeErrorCollector(page);

    const manifestRes = await request.get("/manifest.webmanifest");
    expect(manifestRes.status()).toBe(200);
    const manifestJson = await manifestRes.json();
    expect(manifestJson.short_name).toBe("MyControl");

    const icon192 = await request.get("/icons/icon-192.png");
    expect(icon192.status()).toBe(200);
    expect(icon192.headers()["content-type"]).toContain("image/png");

    const icon512 = await request.get("/icons/icon-512.png");
    expect(icon512.status()).toBe(200);
    expect(icon512.headers()["content-type"]).toContain("image/png");

    await openCleanDashboard(page);

    // Garante Service Worker ativo antes de recarregar
    const swActive = await page.evaluate(async () => {
      if (!("serviceWorker" in navigator)) return false;
      const reg = await navigator.serviceWorker.ready;
      return Boolean(reg.active);
    });
    expect(swActive).toBe(true);

    await loadDemoFromWelcome(page);

    await expect(page.getByText("100% Local · IndexedDB")).toBeVisible();

    // Confirma gravação real no banco IndexedDB antes de limpar o localStorage
    await expect
      .poll(() =>
        page.evaluate(async () => {
          return await new Promise((resolve) => {
            const req = window.indexedDB.open("mycontrol_db", 1);
            req.onerror = () => resolve(0);
            req.onsuccess = () => {
              const db = req.result;
              if (!db.objectStoreNames.contains("app_state")) {
                db.close();
                resolve(0);
                return;
              }
              const tx = db.transaction("app_state", "readonly");
              const getReq = tx.objectStore("app_state").get("root");
              getReq.onsuccess = () => {
                const count =
                  getReq.result?.profiles?.[0]?.transactions?.length || 0;
                db.close();
                resolve(count);
              };
              getReq.onerror = () => {
                db.close();
                resolve(0);
              };
            };
          });
        })
      )
      .toBeGreaterThan(0);

    // Limpa apenas o localStorage: recarga online preenche o cache do SW e recupera dados do IndexedDB
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();

    await expect(page.getByText("Saldo do Período")).toBeVisible();
    await expect(page.getByText("100% Local · IndexedDB")).toBeVisible();

    // Garante controlador SW ativo e simula modo 100% offline
    await page.evaluate(async () => {
      if (navigator.serviceWorker.controller) return;
      await new Promise((resolve) => {
        navigator.serviceWorker.addEventListener("controllerchange", resolve, {
          once: true,
        });
      });
    });

    await context.setOffline(true);
    try {
      await page.reload();
      await expect(page.getByText("Saldo do Período")).toBeVisible();
      await expect(page.getByText("Offline", { exact: true })).toBeVisible();
    } finally {
      await context.setOffline(false);
    }

    expect(errors).toEqual([]);
  });
});
