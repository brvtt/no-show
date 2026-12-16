import { describe, expect, it } from "vitest";
import { readAcceptance } from "./oracle-fixture.ts";
import { APPOINTMENT_STATUSES, type AppointmentStatus } from "./types.ts";
import { transitionAppointment } from "./transition.ts";

const LEGAL: Record<AppointmentStatus, readonly AppointmentStatus[]> = {
  agendada: ["confirmada", "cancelada", "no_asistio"],
  confirmada: ["llego", "cancelada", "no_asistio"],
  llego: ["atendida"],
  atendida: [],
  cancelada: [],
  no_asistio: [],
};

describe("appointment transitions", () => {
  it("does not release a slot cancelled 30 minutes before the start (CA3)", () => {
    const example = readAcceptance().CA3;
    const result = transitionAppointment({
      appointmentId: "CIT-CA3",
      status: "confirmada",
      to: "cancelada",
      startsAt: example.cita_inicio,
      at: example.cancelada_en,
    });

    expect(result.outcome).toBe("applied");
    if (result.outcome === "applied") {
      expect(result.released).toBe(example.esperado_cupo_liberado);
      expect(result.event.released).toBe(false);
    }
  });

  it("rejects no_asistio when the appointment is atendida (CA4)", () => {
    const example = readAcceptance().CA4;
    const result = transitionAppointment({
      appointmentId: "CIT-CA4",
      status: example.estado_actual,
      to: example.intento,
      startsAt: "2026-12-16 14:00",
      at: "2026-12-16 14:00",
    });

    expect(example.esperado).toBe("rechazado");
    expect(result).toEqual({ outcome: "rejected", reason: "illegal_transition" });
  });

  it("releases a cancellation at exactly 60 minutes and not at 59", () => {
    for (const status of ["agendada", "confirmada"] as const) {
      const onTime = transitionAppointment({
        appointmentId: "CIT-0068",
        status,
        to: "cancelada",
        startsAt: "2026-12-17 10:00",
        at: "2026-12-17 09:00",
      });
      const oneMinuteLate = transitionAppointment({
        appointmentId: "CIT-0068",
        status,
        to: "cancelada",
        startsAt: "2026-12-17 10:00",
        at: "2026-12-17 09:01",
      });
      expect(onTime.outcome).toBe("applied");
      expect(oneMinuteLate.outcome).toBe("applied");
      if (onTime.outcome === "applied" && oneMinuteLate.outcome === "applied") {
        expect(onTime.released).toBe(true);
        expect(oneMinuteLate.released).toBe(false);
      }
    }
  });

  it("does not release a slot when the status becomes no_asistio", () => {
    const result = transitionAppointment({
      appointmentId: "CIT-0068",
      status: "confirmada",
      to: "no_asistio",
      startsAt: "2026-12-17 10:00",
      at: "2026-12-17 09:00",
    });

    expect(result.outcome).toBe("applied");
    if (result.outcome === "applied") {
      expect(result.released).toBe(false);
      expect(result.event).toMatchObject({ from: "confirmada", to: "no_asistio", released: false });
    }
  });

  it("rejects every transition outside the literal table, including agendada to llego", () => {
    for (const from of APPOINTMENT_STATUSES) {
      for (const to of APPOINTMENT_STATUSES) {
        const result = transitionAppointment({
          appointmentId: "CIT-1",
          status: from,
          to,
          startsAt: "2026-12-17 10:00",
          at: "2026-12-17 09:00",
        });
        const allowed = LEGAL[from].includes(to);
        expect(result.outcome, `${from} -> ${to}`).toBe(allowed ? "applied" : "rejected");
      }
    }
  });
});
