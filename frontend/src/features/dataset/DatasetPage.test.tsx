import { expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import DatasetPage from "./DatasetPage";
import metadata from "@/lib/dataset-metadata.json";
import { formatInteger } from "@/lib/format";

it("presenta procedencia oficial y niveles sin mezclar unidades", () => {
  render(<DatasetPage />);
  expect(screen.getByRole("heading", { name: "Dataset", level: 1 })).toBeInTheDocument();
  expect(screen.getByText(metadata.source.name)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Catálogo oficial/ })).toHaveAttribute("href", metadata.source.catalogUrl);
  expect(screen.getAllByText(formatInteger(416273)).length).toBeGreaterThan(0);
  expect(screen.getAllByText(formatInteger(83253)).length).toBeGreaterThan(0);
  expect(screen.getAllByText(formatInteger(2715)).length).toBeGreaterThan(0);
  expect(screen.getByText(`${formatInteger(4475)} m s. n. m.`)).toBeInTheDocument();
  expect(screen.getByText(/La logística sí posee test final independiente/)).toBeInTheDocument();
});

it("filtra el diccionario y permite ampliar la muestra real pretest", async () => {
  const user = userEvent.setup();
  render(<DatasetPage />);
  const dictionary = screen.getByRole("heading", { name: /Diccionario de las 16 columnas/ }).closest("[data-slot='card']") as HTMLElement;
  await user.type(within(dictionary).getByLabelText("Buscar columna"), "precipitación registrada");
  expect(within(dictionary).getByText("PP")).toBeInTheDocument();
  expect(within(dictionary).queryByText("ALTITUD")).not.toBeInTheDocument();

  const preview = screen.getByRole("heading", { name: "Muestra real de Imata" }).closest("[data-slot='card']") as HTMLElement;
  expect(within(preview).getAllByRole("row")).toHaveLength(7);
  await user.selectOptions(within(preview).getByRole("combobox", { name: /Filas/ }), "12");
  expect(within(preview).getAllByRole("row")).toHaveLength(13);
  expect(within(preview).getByText("166521")).toBeInTheDocument();
});

it("declara que el EDA no utilizó el test reservado", () => {
  expect(metadata.artifact.reservedTestUsedForEda).toBe(false);
  expect(metadata.counts.trainingFrost + metadata.counts.trainingNoFrost).toBe(metadata.counts.trainExamples);
  expect(metadata.counts.trainExamples + metadata.counts.testExamples).toBe(metadata.counts.totalEligibleExamples);
  expect(metadata.eda.correlationFeatures).toHaveLength(12);
  expect(metadata.eda.correlationMatrix).toHaveLength(12);
  expect(metadata.dictionary).toHaveLength(16);
});
