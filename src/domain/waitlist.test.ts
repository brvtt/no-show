import { describe, expect, it } from "vitest";
import { readAcceptance, readAgenda, readWaitlist } from "./oracle-fixture.ts";
import { transitionAppointment } from "./transition.ts";
import {
  AGENDA_CENTER_ID,
  type Appointment,
  type Offer,
  type Slot,
  type WaitlistEntry,
} from "./types.ts";
import {
  nextCandidate,
  recordOfferResponse,
  sortWaitlist,
  walkWaitlist,
  type QueueInput,
} from "./waitlist.ts";

function entry(
  values: Pick<WaitlistEntry, "patientId" | "priority" | "enrolledOn"> & Partial<WaitlistEntry>,
): WaitlistEntry {
  return {
    identifierTypeCode: "7",
    specialtyCode: "3",
    centerId: AGENDA_CENTER_ID,
    ...values,
  };
}

function releasedSlot(overrides: Partial<Slot> = {}): Slot {
  return {
    appointmentId: "CIT-0068",
    specialtyCode: "3",
    centerId: AGENDA_CENTER_ID,
    startsAt: "2026-12-17 10:00",
    durationMinutes: 30,
    professionalId: "PROF-01",
    box: "B1",
    consultationTypeCode: "1",
    released: true,
    ...overrides,
  };
}

function slotFrom(appointment: Appointment, released: boolean): Slot {
  return releasedSlot({
    appointmentId: appointment.id,
    specialtyCode: appointment.specialtyCode,
    startsAt: appointment.startsAt,
    durationMinutes: appointment.durationMinutes,
    professionalId: appointment.professionalId,
    box: appointment.box,
    consultationTypeCode: appointment.consultationTypeCode,
    released,
  });
}

function cardiologyQueue(): WaitlistEntry[] {
  const example = readAcceptance().CA1;
  return example.lista_espera.map((row) =>
    entry({
      patientId: row.paciente_id,
      priority: row.prioridad,
      enrolledOn: row.fecha_ingreso,
      centerId: example.cupo.centro_id,
    }),
  );
}

describe("waitlist order and offers", () => {
  it("offers the cardiology slot to PAC-022 before PAC-014 and PAC-031 (CA1)", () => {
    const example = readAcceptance().CA1;
    const sorted = sortWaitlist(cardiologyQueue());

    expect(sorted.map((row) => row.patientId)).toEqual([...example.esperado_orden]);
    expect(example.lista_espera.map((row) => row.paciente_id)).not.toEqual([...example.esperado_orden]);
  });

  it("records the rejection and the next open offer without a second-offer sentence (CA2)", () => {
    const example = readAcceptance().CA2;
    const answer = example.ofertas[0];
    if (!answer || answer.respuesta !== "rechaza") {
      throw new Error("CA2 oracle no longer starts with a rejection");
    }
    const offers: Offer[] = [];
    const result = recordOfferResponse({
      slot: releasedSlot({ startsAt: readAcceptance().CA1.cupo.inicio }),
      waitlist: cardiologyQueue(),
      appointments: [],
      offers,
      patientId: answer.paciente_id,
      response: "rechaza",
      at: "2026-12-17 09:00",
    });

    expect(offers).toHaveLength(0);
    expect(result.outcome).toBe("recorded");
    if (result.outcome !== "recorded") {
      return;
    }
    expect(result.offers).toHaveLength(example.esperado_ofertas_registradas);
    expect(result.offers[0]).toMatchObject({ patientId: "PAC-022", response: "rechaza" });
    expect(result.offers[1]).toMatchObject({
      patientId: example.esperado_siguiente,
      response: null,
      at: null,
    });
    expect(result.next?.patientId).toBe(example.esperado_siguiente);
    expect(result.recoveredAppointment).toBeNull();
  });

  it("releases CIT-0068 at 09:00 and offers PAC-022, skipping the other center", () => {
    const example = readAcceptance().ejemplos_adicionales_con_los_archivos.cupo_cardiologia;
    const appointment = readAgenda().find((row) => row.id === example.cita_id);
    if (!appointment) {
      throw new Error(`Missing ${example.cita_id}`);
    }
    const transition = transitionAppointment({
      appointmentId: appointment.id,
      status: appointment.status,
      to: "cancelada",
      startsAt: appointment.startsAt,
      at: example.si_se_cancela_antes_de,
    });

    expect(example.nota).toContain("PAC-070");
    expect(example.nota).toContain("CEN-02");
    expect(appointment.status).toBe("confirmada");
    expect(transition.outcome).toBe("applied");
    if (transition.outcome === "applied") {
      expect(transition.released).toBe(true);
    }

    const input: QueueInput = {
      slot: slotFrom(appointment, true),
      waitlist: readWaitlist(),
      appointments: readAgenda(),
      offers: [],
    };
    const next = nextCandidate(input);
    const eligible = walkWaitlist(input).filter((step) => step.kind === "eligible");

    expect(next.outcome).toBe("found");
    if (next.outcome === "found") {
      expect(next.patientId).toBe(example.esperado_primero);
      expect(next.skipped).toContainEqual({ patientId: "PAC-070", reason: "other_center" });
    }
    expect(eligible[0]?.patientId).toBe(example.esperado_primero);
    expect(eligible[1]?.patientId).toBe(example.esperado_segundo);
  });

  it("skips PAC-060 and offers CIT-0088 to PAC-061", () => {
    const example = readAcceptance().ejemplos_adicionales_con_los_archivos.cupo_dermatologia;
    const appointment = readAgenda().find((row) => row.id === example.cita_id);
    const conflict = readAgenda().find((row) => row.id === "CIT-0086");
    if (!appointment || !conflict) {
      throw new Error("Missing dermatology fixture");
    }
    const transition = transitionAppointment({
      appointmentId: appointment.id,
      status: appointment.status,
      to: "cancelada",
      startsAt: appointment.startsAt,
      at: example.si_se_cancela_antes_de,
    });
    const input: QueueInput = {
      slot: slotFrom(appointment, true),
      waitlist: readWaitlist(),
      appointments: readAgenda(),
      offers: [],
    };
    const next = nextCandidate(input);

    expect(example.nota).toContain("PAC-060");
    expect(example.nota).toContain("CIT-0086");
    expect(conflict.patientId).toBe("PAC-060");
    expect(conflict.startsAt).toBe(appointment.startsAt);
    expect(conflict.status).toBe("confirmada");
    expect(transition.outcome).toBe("applied");
    if (transition.outcome === "applied") {
      expect(transition.released).toBe(true);
    }
    expect(next.outcome).toBe("found");
    if (next.outcome === "found") {
      expect(next.patientId).toBe(example.esperado_primero);
      expect(next.skipped).toContainEqual({
        patientId: "PAC-060",
        reason: "overlapping_appointment",
      });
    }
  });

  it("ranks Alta before Media before Baja, not as text", () => {
    const sorted = sortWaitlist([
      entry({ patientId: "PAC-003", priority: "Baja", enrolledOn: "2026-01-01" }),
      entry({ patientId: "PAC-002", priority: "Media", enrolledOn: "2026-01-01" }),
      entry({ patientId: "PAC-001", priority: "Alta", enrolledOn: "2026-06-01" }),
    ]);

    expect(sorted.map((row) => row.patientId)).toEqual(["PAC-001", "PAC-002", "PAC-003"]);
  });

  it("breaks equal priority and enrollment by patient id", () => {
    const sorted = sortWaitlist([
      entry({ patientId: "PAC-020", priority: "Alta", enrolledOn: "2026-11-01" }),
      entry({ patientId: "PAC-001", priority: "Media", enrolledOn: "2026-11-01" }),
      entry({ patientId: "PAC-003", priority: "Alta", enrolledOn: "2026-11-01" }),
    ]);

    expect(sorted.map((row) => row.patientId)).toEqual(["PAC-003", "PAC-020", "PAC-001"]);
  });

  it("opens the next offer when the answer is no_contesta", () => {
    const result = recordOfferResponse({
      slot: releasedSlot(),
      waitlist: [
        entry({ patientId: "PAC-022", priority: "Alta", enrolledOn: "2026-11-28" }),
        entry({ patientId: "PAC-014", priority: "Alta", enrolledOn: "2026-12-01" }),
      ],
      appointments: [],
      offers: [],
      patientId: "PAC-022",
      response: "no_contesta",
      at: "2026-12-17 09:00",
    });

    expect(result.outcome).toBe("recorded");
    if (result.outcome === "recorded") {
      expect(result.offers[0]).toMatchObject({ patientId: "PAC-022", response: "no_contesta" });
      expect(result.offers[1]).toMatchObject({ patientId: "PAC-014", response: null });
      expect(result.recoveredAppointment).toBeNull();
    }
  });

  it("recovers the slot on accept with a new confirmada appointment", () => {
    const result = recordOfferResponse({
      slot: releasedSlot(),
      waitlist: cardiologyQueue(),
      appointments: [],
      offers: [],
      patientId: "PAC-022",
      response: "acepta",
      at: "2026-12-17 09:00",
    });

    expect(result.outcome).toBe("recorded");
    if (result.outcome !== "recorded") {
      return;
    }
    expect(result.offers).toEqual([
      {
        appointmentId: "CIT-0068",
        patientId: "PAC-022",
        response: "acepta",
        at: "2026-12-17 09:00",
      },
    ]);
    expect(result.next).toBeNull();
    expect(result.recoveredAppointment).toEqual({
      startsAt: "2026-12-17 10:00",
      durationMinutes: 30,
      professionalId: "PROF-01",
      box: "B1",
      specialtyCode: "3",
      consultationTypeCode: "1",
      patientId: "PAC-022",
      identifierTypeCode: "7",
      status: "confirmada",
    });
  });

  it("fills the open offer once and does not change a recorded answer", () => {
    const first = recordOfferResponse({
      slot: releasedSlot(),
      waitlist: cardiologyQueue(),
      appointments: [],
      offers: [],
      patientId: "PAC-022",
      response: "rechaza",
      at: "2026-12-17 09:00",
    });
    if (first.outcome !== "recorded") {
      throw new Error("expected the first answer to be recorded");
    }
    const open = first.offers[1];
    expect(open?.response).toBeNull();

    const second = recordOfferResponse({
      slot: releasedSlot(),
      waitlist: cardiologyQueue(),
      appointments: [],
      offers: first.offers,
      patientId: "PAC-014",
      response: "acepta",
      at: "2026-12-17 09:10",
    });
    expect(open?.response).toBeNull();
    expect(second.outcome).toBe("recorded");
    if (second.outcome !== "recorded") {
      return;
    }
    expect(second.offers[1]).toMatchObject({ patientId: "PAC-014", response: "acepta" });
    expect(second.recoveredAppointment?.status).toBe("confirmada");
    expect(second.offers).toHaveLength(2);

    const third = recordOfferResponse({
      slot: releasedSlot(),
      waitlist: cardiologyQueue(),
      appointments: [],
      offers: second.offers,
      patientId: "PAC-014",
      response: "rechaza",
      at: "2026-12-17 09:20",
    });
    expect(third).toEqual({ outcome: "rejected", reason: "already_answered" });
  });

  it("rejects an answer from someone who is not next", () => {
    const result = recordOfferResponse({
      slot: releasedSlot(),
      waitlist: cardiologyQueue(),
      appointments: [],
      offers: [],
      patientId: "PAC-031",
      response: "acepta",
      at: "2026-12-17 09:00",
    });

    expect(result).toEqual({ outcome: "rejected", reason: "not_eligible" });
  });

  it("leaves the slot released and unrecovered when nobody else is eligible", () => {
    const result = recordOfferResponse({
      slot: releasedSlot(),
      waitlist: [entry({ patientId: "PAC-022", priority: "Alta", enrolledOn: "2026-11-28" })],
      appointments: [],
      offers: [],
      patientId: "PAC-022",
      response: "rechaza",
      at: "2026-12-17 09:00",
    });

    expect(result.outcome).toBe("recorded");
    if (result.outcome === "recorded") {
      expect(result.offers).toHaveLength(1);
      expect(result.next).toBeNull();
      expect(result.recoveredAppointment).toBeNull();
    }
  });

  it("does not recover a slot whose box or professional is still occupied", () => {
    const waitlist = [entry({ patientId: "PAC-022", priority: "Alta", enrolledOn: "2026-11-28" })];
    const base: Appointment = {
      id: "CIT-OTHER",
      startsAt: "2026-12-17 10:00",
      durationMinutes: 30,
      professionalId: "PROF-09",
      box: "B1",
      specialtyCode: "53",
      consultationTypeCode: "1",
      patientId: "PAC-999",
      identifierTypeCode: "7",
      status: "confirmada",
    };

    expect(
      recordOfferResponse({
        slot: releasedSlot(),
        waitlist,
        appointments: [base],
        offers: [],
        patientId: "PAC-022",
        response: "acepta",
        at: "2026-12-17 09:00",
      }),
    ).toEqual({ outcome: "rejected", reason: "slot_occupied" });

    expect(
      recordOfferResponse({
        slot: releasedSlot(),
        waitlist,
        appointments: [{ ...base, box: "B8", professionalId: "PROF-01" }],
        offers: [],
        patientId: "PAC-022",
        response: "acepta",
        at: "2026-12-17 09:00",
      }),
    ).toEqual({ outcome: "rejected", reason: "slot_occupied" });
  });

  it("ignores offers that belong to another appointment", () => {
    const result = recordOfferResponse({
      slot: releasedSlot(),
      waitlist: cardiologyQueue(),
      appointments: [],
      offers: [
        {
          appointmentId: "CIT-OTHER",
          patientId: "PAC-022",
          response: "rechaza",
          at: "2026-12-17 08:00",
        },
      ],
      patientId: "PAC-022",
      response: "acepta",
      at: "2026-12-17 09:00",
    });

    expect(result.outcome).toBe("recorded");
    if (result.outcome === "recorded") {
      const own = result.offers.filter((offer) => offer.appointmentId === "CIT-0068");
      expect(own).toEqual([
        {
          appointmentId: "CIT-0068",
          patientId: "PAC-022",
          response: "acepta",
          at: "2026-12-17 09:00",
        },
      ]);
    }
  });

  it("does not offer a slot for appointments already cancelada in the package", () => {
    const cancelled = readAgenda().filter((row) => row.status === "cancelada");
    expect(cancelled).toHaveLength(5);
    for (const appointment of cancelled) {
      expect(
        nextCandidate({
          slot: slotFrom(appointment, false),
          waitlist: readWaitlist(),
          appointments: readAgenda(),
          offers: [],
        }),
      ).toEqual({ outcome: "none", reason: "not_released", skipped: [] });
    }
  });
});
