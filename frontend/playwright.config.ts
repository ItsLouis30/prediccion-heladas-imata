import { defineConfig, devices } from "@playwright/test";

/**
 * E2E contra el backend FastAPI REAL (no usa respuestas simuladas).
 * Requisitos: API en VITE_API_BASE_URL (por defecto http://127.0.0.1:8000).
 * PW_CHANNEL permite usar un navegador instalado (msedge, chrome) sin descargar Chromium.
 */
const channel = process.env.PW_CHANNEL;

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:5173",
    trace: "retain-on-failure",
    ...(channel ? { channel } : {}),
  },
  projects: [
    { name: "escritorio", use: { ...devices["Desktop Chrome"], ...(channel ? { channel } : {}) } },
    { name: "movil", use: { ...devices["Pixel 7"], ...(channel ? { channel } : {}) } },
  ],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:5173",
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
