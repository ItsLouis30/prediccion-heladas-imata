import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

/** Navega con la barra lateral (escritorio) o el menú lateral (móvil). */
async function goTo(page: Page, label: string) {
  const menu = page.getByRole("button", { name: "Abrir menú de navegación" });
  if (await menu.isVisible()) {
    await menu.click();
    await page.getByRole("dialog").getByRole("link", { name: new RegExp(`^${label}`) }).click();
  } else {
    await page.getByRole("link", { name: label, exact: true }).first().click();
  }
}

test("Inicio carga datos reales de la estación y del modelo", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Comprende las heladas de Imata");
  await expect(page.getByText("Probado con datos que nunca vio")).toBeVisible();
  await expect(page.getByText(/Test final con 545 pares/)).toBeVisible();
});

test("navegación por las seis secciones", async ({ page }) => {
  await page.goto("/");
  const sections: Array<[string, RegExp]> = [
    ["Predicción histórica", /fecha del registro/],
    ["Laboratorio", /Simula condiciones/],
    ["Explicabilidad", /Qué factores influyen/],
    ["Evaluación", /Qué tan bien funcionó/],
    ["Información", /Acerca del proyecto/],
  ];
  for (const [label, heading] of sections) {
    await goTo(page, label);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
  }
});

test("Laboratorio: predicción, explicación y comparación A/B con la API real", async ({ page }) => {
  await page.goto("/laboratorio");
  await page.getByRole("button", { name: /Ejemplo documentado/ }).click();
  await page.getByRole("button", { name: /Calcular probabilidad/ }).click();
  await expect(page.getByText(/Clasificado como (helada|sin helada)/)).toBeVisible();
  await expect(page.getByText("Por qué el modelo dio este resultado")).toBeVisible();
  await expect(page.getByText(/Un dato no estaba disponible/)).toBeVisible();

  // A = B debe dar diferencia 0 pp (criterio del plan técnico).
  await page.getByRole("button", { name: /Usar valores del formulario/ }).click();
  await page.getByRole("button", { name: /Comparar escenarios/ }).click();
  await expect(page.getByText(/Los dos escenarios son idénticos/)).toBeVisible();
  await expect(page.getByText(/^0[.,]0 pp$/)).toBeVisible();
});

test("Explicabilidad global muestra los 12 coeficientes", async ({ page }) => {
  await page.goto("/explicabilidad");
  const rows = page.getByRole("table", { name: /Coeficientes globales/ }).locator("tbody tr");
  await expect(rows).toHaveCount(12);
});

test("Evaluación muestra métricas del test final servidas por la API", async ({ page }) => {
  await page.goto("/evaluacion");
  await expect(page.getByText("0.878").first()).toBeVisible();
  await expect(page.getByText("Matrices de confusión")).toBeVisible();
  await page.getByRole("button", { name: /Validación cronológica/ }).click();
  await expect(page.getByText("Promedio de los cuatro años")).toBeVisible();
});

test("Predicción histórica responde al estado del CSV en el servidor", async ({ page, request }) => {
  const health = await (await request.get(`${process.env.VITE_API_BASE_URL ?? "http://127.0.0.1:8000"}/api/v1/health`)).json();
  await page.goto("/historica");
  if (!health.historical_data_available) {
    await expect(page.getByText("Los datos históricos no están disponibles en el servidor")).toBeVisible();
    await expect(page.getByRole("button", { name: /Consultar predicción/ })).toBeDisabled();
  } else {
    await page.getByLabel("Fecha", { exact: true }).fill("2022-12-30");
    await page.getByRole("button", { name: /Consultar predicción/ }).click();
    await expect(page.getByText(/Clasificado como (helada|sin helada)/)).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText("Señales que usó el modelo")).toBeVisible();
    await expect(page.getByText(/Sábado, 31 de diciembre de 2022/i)).toBeVisible();

    // Observaciones: cambio de resolución y paginación del servidor.
    await expect(page.locator(".recharts-line").first()).toBeVisible({ timeout: 60_000 });
    await page.getByRole("tab", { name: "Horaria" }).click();
    await expect(page.getByText(/Rango consultado: 29 dic\. 2022/)).toBeVisible({ timeout: 60_000 });
    await page.getByRole("button", { name: "Ver tabla" }).click();
    await expect(page.getByText(/^1–24 de \d+ registros$/)).toBeVisible({ timeout: 60_000 });
    await page.getByRole("button", { name: "Página siguiente" }).click();
    await expect(page.getByText(/^25–48 de \d+ registros$/)).toBeVisible({ timeout: 60_000 });
    await page.getByRole("tab", { name: "Diaria" }).click();
    await expect(page.getByText(/^1–\d+ de \d+ registros$/)).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText(/error inesperado/)).toHaveCount(0);

    // Fecha con menos de 20 lecturas válidas: 422 del servidor.
    await page.getByLabel("Fecha", { exact: true }).fill("2016-04-01");
    await page.getByRole("button", { name: /Consultar predicción/ }).click();
    await expect(page.getByText("Esta fecha no es elegible: elige otra")).toBeVisible({ timeout: 60_000 });
  }
});

test("Multimodelo V2: salidas, explicación y evidencia separada", async ({ page, request }, testInfo) => {
  const apiBase = process.env.VITE_API_BASE_URL ?? "http://127.0.0.1:8000";
  const health = await (await request.get(`${apiBase}/api/v1/health`)).json();
  await page.goto("/multimodelo");
  await expect(page.getByRole("heading", { level: 1, name: "Dos perspectivas para una misma fecha" })).toBeVisible();
  await expect(page.getByText(/Ridge no tiene test final independiente/)).toBeVisible();
  await expect(page.getByText(/545 casos elegibles/)).toBeVisible();
  await page.getByLabel("Fecha de emisión").fill("2022-08-15");
  await page.getByRole("button", { name: /Consultar resultados/ }).click();
  if (health.historical_data_available) {
    await expect(page.getByText("Lectura conjunta")).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText("Probabilidad estimada de helada")).toBeVisible();
    await expect(page.getByText("Intervalo empírico", { exact: true })).toBeVisible();
    await expect(page.getByText(/La mínima horaria observada fue/)).toBeVisible();
    await page.getByText("¿Cómo se explica cada resultado?").click();
    await expect(page.getByText(/Estos aportes describen el cálculo/)).toBeVisible();
    const figures = resolve("../reports/figures");
    mkdirSync(figures, { recursive: true });
    await page.screenshot({ path: resolve(figures, `v2_multimodelo_${testInfo.project.name}.png`), fullPage: true });
  } else {
    await expect(page.getByText(/no está disponible|no se pudo conectar/i).first()).toBeVisible();
  }
});
