import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

const output = resolve("../reports/figures/v2_final_ui");
mkdirSync(output, { recursive: true });

async function shot(page: Page, name: string, project: string) {
  await expect(page.getByText("Preparando una explicación del caso…")).toHaveCount(0, { timeout: 20000 });
  await page.screenshot({ path: resolve(output, `${name}_${project}.png`), fullPage: true, animations: "disabled" });
}

test("navegación, ciencia separada y capturas de siete pantallas", async ({ page }, info) => {
  const pages: Array<[string, string, RegExp]> = [
    ["/", "inicio", /Comprende las heladas de Imata/],
    ["/historica", "historica", /Dos resultados para una fecha del registro/],
    ["/laboratorio", "laboratorio", /Explora ambos modelos/],
    ["/corridas", "corridas", /Cuatro corridas experimentales/],
    ["/explicabilidad", "explicabilidad", /Qué factores influyen/],
    ["/evaluacion", "evaluacion", /Qué tan bien funcionó/],
    ["/informacion", "informacion", /Acerca del proyecto/],
  ];
  for (const [path, name, heading] of pages) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
    if (path === "/evaluacion") await expect(page.getByText(/Ridge experimental · validación pretest/)).toBeVisible();
    if (path === "/explicabilidad") {
      await page.getByRole("button", { name: "Reconstruir estimaciones" }).click();
      await expect(page.getByRole("img", { name: "Doce contribuciones de la regresión logística" })).toBeVisible({ timeout: 60000 });
      await expect(page.getByRole("img", { name: "Veintiuna contribuciones de Ridge" })).toBeVisible({ timeout: 60000 });
    }
    await shot(page, name, info.project.name);
  }
});

test("laboratorio: 21 entradas, salida doble, XAI visual y chat con respaldo", async ({ page }, info) => {
  await page.goto("/laboratorio");
  await page.getByRole("button", { name: "Cargar valores de referencia" }).first().click();
  const minimum = page.getByLabel("Temperatura mínima del día", { exact: true }).first();
  const slider = page.getByRole("slider", { name: /Temperatura mínima del día/ }).first();
  await minimum.fill("-7");
  await expect(slider).toHaveValue("-7");
  await slider.fill("-6");
  await expect(minimum).toHaveValue("-6");
  await page.getByRole("button", { name: "Analizar ambos modelos" }).click();
  await expect(page.getByText("Probabilidad estimada de helada")).toBeVisible();
  await expect(page.getByText(/Mínima horaria estimada/)).toBeVisible();
  await expect(page.getByRole("img", { name: "Doce contribuciones de la regresión logística" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Veintiuna contribuciones de Ridge" })).toBeVisible();
  await expect(page.getByText("Comparación histórica")).toHaveCount(0);
  await expect(page.getByText(/Comparación A\/B/)).toHaveCount(0);
  await expect(page.getByText("Interpretación y recomendaciones")).toBeVisible();
  await page.getByText("Preguntar sobre este resultado").click();
  await page.getByRole("button", { name: "¿Qué significa el intervalo?" }).click();
  await page.getByRole("button", { name: "Preguntar", exact: true }).click();
  await expect(page.getByText(/Asistente:/)).toBeVisible();
  await shot(page, "laboratorio_xai_chat", info.project.name);
});

test("cuatro corridas reales pretest y consulta histórica", async ({ page }, info) => {
  await page.goto("/corridas");
  for (const [index, date] of ["2022-06-11", "2019-01-05", "2019-01-18", "2020-02-22"].entries()) {
    await page.getByRole("button", { name: new RegExp(`Corrida ${index + 1}`) }).click();
    await expect(page.getByText(`Emisión: ${date}`)).toBeVisible();
    await expect(page.getByText(/OOF Ridge:/)).toBeVisible();
    await page.getByRole("button", { name: "Ejecutar análisis completo" }).click();
    await expect(page.getByText("Lectura conjunta")).toBeVisible({ timeout: 60000 });
  }
  await shot(page, "cuatro_corridas", info.project.name);
  await page.goto("/historica");
  await page.getByLabel("Fecha", { exact: true }).fill("2022-08-15");
  await page.getByRole("button", { name: "Consultar ambos modelos" }).click();
  await expect(page.getByText("Lectura conjunta")).toBeVisible({ timeout: 60000 });
  await expect(page.locator(".recharts-line").first()).toBeVisible({ timeout: 60000 });
  await shot(page, "historica_resultado", info.project.name);
});

test("respeta la preferencia de movimiento reducido", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/laboratorio");
  await page.getByRole("button", { name: "Cargar valores de referencia" }).first().click();
  await page.getByRole("button", { name: "Analizar ambos modelos" }).click();
  await expect(page.getByText("Probabilidad estimada de helada")).toBeVisible();
  const duration = await page.getByRole("img", { name: /Probabilidad de helada/ }).locator("div").evaluate((element) => element.ownerDocument.defaultView!.getComputedStyle(element).transitionDuration);
  expect(parseFloat(duration)).toBeLessThan(0.01);
});
