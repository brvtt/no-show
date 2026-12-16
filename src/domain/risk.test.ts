import { describe, expect, it } from "vitest";
import { readAcceptance, readAgenda, readHistory } from "./oracle-fixture.ts";
import { hasNoShowRisk } from "./risk.ts";
import { type Appointment, type AttendanceRecord } from "./types.ts";

function absence(on: string): AttendanceRecord {
  return { patientId: "PAC-X", on, status: "no_asistio" };
}

function appointmentAt(startsAt: string, status: Appointment["status"]): Appointment {
  return {
    id: "CIT-X",
    startsAt,
    durationMinutes: 30,
    professionalId: "PROF-01",
    box: "B1",
    specialtyCode: "3",
    consultationTypeCode: "1",
    patientId: "PAC-X",
    identifierTypeCode: "7",
    status,
  };
}

describe("no-show risk", () => {
  it("marks PAC-052 on the reference day (CA5)", () => {
    const example = readAcceptance().CA5;
    const history = readHistory().filter((row) => row.patientId === example.paciente_id);
    const dates = history
      .filter((row) => row.status === "no_asistio")
      .map((row) => row.on)
      .sort();

    expect(example.fecha_referencia).toBe("2026-12-16");
    expect(dates).toEqual([...example.inasistencias_en_historial].sort());
    expect(
      hasNoShowRisk({
        patientId: example.paciente_id,
        history: readHistory(),
        appointments: readAgenda(),
      }),
    ).toBe(example.esperado_riesgo_inasistencia);
  });

  it("does not mark PAC-028, PAC-042, or PAC-173", () => {
    const history = readHistory();
    const appointments = readAgenda();
    for (const patientId of ["PAC-028", "PAC-042", "PAC-173"]) {
      expect(
        hasNoShowRisk({ patientId, history, appointments }),
        patientId,
      ).toBe(false);
    }
  });

  it("counts an agenda no_asistio inside the window for PAC-239", () => {
    const history = readHistory();
    expect(hasNoShowRisk({ patientId: "PAC-239", history, appointments: [] })).toBe(false);
    expect(
      hasNoShowRisk({ patientId: "PAC-239", history, appointments: readAgenda() }),
    ).toBe(true);
  });

  it("counts no_asistio only inside the inclusive reference window", () => {
    expect(
      hasNoShowRisk({
        patientId: "PAC-X",
        history: [absence("2026-09-16"), absence("2026-09-17")],
        appointments: [],
      }),
    ).toBe(false);
    expect(
      hasNoShowRisk({
        patientId: "PAC-X",
        history: [absence("2026-09-17"), absence("2026-12-16")],
        appointments: [],
      }),
    ).toBe(true);
    expect(
      hasNoShowRisk({
        patientId: "PAC-X",
        history: [absence("2026-12-16"), absence("2026-12-17")],
        appointments: [],
      }),
    ).toBe(false);
    expect(
      hasNoShowRisk({
        patientId: "PAC-X",
        history: [absence("2026-12-16")],
        appointments: [appointmentAt("2026-12-17 10:00", "no_asistio")],
      }),
    ).toBe(false);
  });
});
