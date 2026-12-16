import { describe, expect, it } from "vitest";
import { officialValue } from "./official-codes.ts";
import {
  readCenters,
  readOfficialCatalog,
  readSourceSpecialtyLabels,
} from "./oracle-fixture.ts";

const SPECIALTY_VALUES: Record<string, string> = {
  "3": "Cardiología",
  "12": "Dermatología",
  "18": "Gastroenterología Adulto",
  "30": "Medicina Interna",
  "48": "Psiquiatría Adulto",
  "53": "Traumatología y Ortopedia",
};

describe("official N°231 codes", () => {
  it("uses the official specialty value, not the name stored in the package", () => {
    const catalog = readOfficialCatalog("especialidad-subespecialidad_medica_v1.0.0.csv");
    const labels = readSourceSpecialtyLabels();

    for (const [code, value] of Object.entries(SPECIALTY_VALUES)) {
      expect(officialValue(catalog, code), code).toBe(value);
      const sourceLabels = new Set(
        labels.filter((row) => row.code === code).map((row) => row.label),
      );
      expect(sourceLabels.size).toBeGreaterThan(0);
      for (const label of sourceLabels) {
        if (label !== value) {
          expect(officialValue(catalog, code)).not.toBe(label);
        }
      }
    }

    expect(labels.find((row) => row.code === "48")?.label).toBe("Salud mental");
  });

  it("resolves consultation, identifier, region, and commune codes used by the centers", () => {
    const consultations = readOfficialCatalog("consulta_clinica_v1.0.0.csv");
    const identifiers = readOfficialCatalog("tipo_identificador_v1.0.0.csv");
    const regions = readOfficialCatalog("region_v1.0.0.csv");
    const communes = readOfficialCatalog("comuna_v1.0.0.csv");
    const cen01 = readCenters().find((center) => center.id === "CEN-01");
    const cen02 = readCenters().find((center) => center.id === "CEN-02");
    if (!cen01 || !cen02) {
      throw new Error("Missing centers");
    }

    expect(officialValue(consultations, "1")).toBe("Primera consulta");
    expect(officialValue(consultations, "2")).toBe("Consulta de seguimiento");
    expect(officialValue(identifiers, "7")).toBe("Número de Historia Clínica");
    expect(officialValue(regions, cen01.regionCode)).toBe("Metropolitana de Santiago");
    expect(officialValue(communes, cen01.communeCode)).toBe("Providencia");
    expect(officialValue(communes, cen02.communeCode)).toBe("Ñuñoa");
  });
});
