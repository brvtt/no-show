import { describe, expect, it } from "vitest";
import { listReminders } from "./reminders.ts";
import { type Appointment, type AttendanceRecord } from "./types.ts";

function appointment(partial: Pick<Appointment, "id" | "startsAt" | "patientId" | "status">): Appointment {
  return {
    durationMinutes: 30,
    professionalId: "PROF-01",
    box: "B1",
    specialtyCode: "3",
    consultationTypeCode: "1",
    identifierTypeCode: "7",
    ...partial,
  };
}

const history: AttendanceRecord[] = [
  { patientId: "PAC-001", on: "2026-10-01", status: "no_asistio" },
  { patientId: "PAC-001", on: "2026-11-01", status: "no_asistio" },
];

describe("reminders", () => {
  const appointments = [
    appointment({ id: "CIT-0002", startsAt: "2026-12-18 09:00", patientId: "PAC-001", status: "confirmada" }),
    appointment({ id: "CIT-0001", startsAt: "2026-12-17 09:00", patientId: "PAC-001", status: "agendada" }),
    appointment({ id: "CIT-0003", startsAt: "2026-12-16 11:00", patientId: "PAC-001", status: "confirmada" }),
    appointment({ id: "CIT-0004", startsAt: "2026-12-17 10:00", patientId: "PAC-001", status: "atendida" }),
    appointment({ id: "CIT-0005", startsAt: "2026-12-17 08:00", patientId: "PAC-002", status: "agendada" }),
  ];

  it("keeps future visits of at-risk patients, nearest first", () => {
    const reminders = listReminders({
      appointments,
      history,
      at: "2026-12-16 12:00",
    });

    expect(reminders.map((row) => row.appointmentId)).toEqual(["CIT-0001", "CIT-0002"]);
  });

  it("does not move the risk window when the clock moves", () => {
    const reminders = listReminders({
      appointments,
      history,
      at: "2026-12-17 09:30",
    });

    expect(reminders.map((row) => row.appointmentId)).toEqual(["CIT-0002"]);
  });
});
