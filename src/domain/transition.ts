import { minutesUntil } from "./time.ts";
import { type AppointmentStatus } from "./types.ts";

const TRANSITIONS: Record<AppointmentStatus, readonly AppointmentStatus[]> = {
  agendada: ["confirmada", "cancelada", "no_asistio"],
  confirmada: ["llego", "cancelada", "no_asistio"],
  llego: ["atendida"],
  atendida: [],
  cancelada: [],
  no_asistio: [],
};

export function legalTargets(from: AppointmentStatus): readonly AppointmentStatus[] {
  return TRANSITIONS[from];
}

export type StatusEvent = {
  appointmentId: string;
  from: AppointmentStatus;
  to: AppointmentStatus;
  at: string;
  released: boolean;
};

export type TransitionResult =
  | {
      outcome: "applied";
      status: AppointmentStatus;
      released: boolean;
      event: StatusEvent;
    }
  | {
      outcome: "rejected";
      reason: "illegal_transition";
    };

export function transitionAppointment(input: {
  appointmentId: string;
  status: AppointmentStatus;
  to: AppointmentStatus;
  startsAt: string;
  at: string;
}): TransitionResult {
  const allowed = legalTargets(input.status);
  if (!allowed.includes(input.to)) {
    return { outcome: "rejected", reason: "illegal_transition" };
  }
  // Cancellation releases the slot at 60 minutes or more before the start.
  // 09:00 releases a 10:00 appointment; 09:30 does not. no_asistio never does.
  const released = input.to === "cancelada" && minutesUntil(input.startsAt, input.at) >= 60;
  const event: StatusEvent = {
    appointmentId: input.appointmentId,
    from: input.status,
    to: input.to,
    at: input.at,
    released,
  };
  return { outcome: "applied", status: input.to, released, event };
}
