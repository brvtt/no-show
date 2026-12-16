import { rangesOverlap } from "./time.ts";
import {
  PRIORITIES,
  isActiveStatus,
  type Appointment,
  type Offer,
  type Priority,
  type RecoveredAppointment,
  type Slot,
  type WaitlistEntry,
} from "./types.ts";

export type SkipReason = "other_center" | "overlapping_appointment";

export type SkippedPatient = {
  patientId: string;
  reason: SkipReason;
};

export type QueueStep =
  | SkippedPatient & { kind: "skipped" }
  | {
      kind: "eligible";
      patientId: string;
      priority: Priority;
      enrolledOn: string;
    };

export type QueueInput = {
  slot: Slot;
  waitlist: readonly WaitlistEntry[];
  appointments: readonly Appointment[];
  offers: readonly Offer[];
};

export type SelectedPatient = {
  patientId: string;
  priority: Priority;
  enrolledOn: string;
  skipped: readonly SkippedPatient[];
};

export type NextCandidateResult =
  | ({ outcome: "found" } & SelectedPatient)
  | {
      outcome: "none";
      reason: "not_released" | "nobody_eligible";
      skipped: readonly SkippedPatient[];
    };

export type RecordOfferResult =
  | {
      outcome: "recorded";
      offers: Offer[];
      recoveredAppointment: RecoveredAppointment | null;
      next: SelectedPatient | null;
    }
  | {
      outcome: "rejected";
      reason: "not_released" | "not_eligible" | "already_answered" | "slot_occupied";
    };

function priorityRank(priority: Priority): number {
  const rank = PRIORITIES.indexOf(priority);
  if (rank === -1) {
    throw new Error(`Unknown priority: ${priority}`);
  }
  return rank;
}

export function compareWaitlist(left: WaitlistEntry, right: WaitlistEntry): number {
  const byPriority = priorityRank(left.priority) - priorityRank(right.priority);
  if (byPriority !== 0) {
    return byPriority;
  }
  if (left.enrolledOn !== right.enrolledOn) {
    return left.enrolledOn < right.enrolledOn ? -1 : 1;
  }
  if (left.patientId !== right.patientId) {
    return left.patientId < right.patientId ? -1 : 1;
  }
  return 0;
}

export function sortWaitlist(entries: readonly WaitlistEntry[]): WaitlistEntry[] {
  return [...entries].sort(compareWaitlist);
}

function sameSlot(offer: Offer, appointmentId: string): boolean {
  return offer.appointmentId === appointmentId;
}

/**
 * The appointment that opened the slot is the one being cancelled.
 * It must not count as an occupant of its own box or of its patient's hour.
 */
function isOtherActive(appointment: Appointment, slot: Slot): boolean {
  return appointment.id !== slot.appointmentId && isActiveStatus(appointment.status);
}

function overlapsSlot(appointment: Appointment, slot: Slot): boolean {
  return rangesOverlap(
    appointment.startsAt,
    appointment.durationMinutes,
    slot.startsAt,
    slot.durationMinutes,
  );
}

function patientHasOverlap(patientId: string, slot: Slot, appointments: readonly Appointment[]): boolean {
  return appointments.some(
    (appointment) =>
      appointment.patientId === patientId &&
      isOtherActive(appointment, slot) &&
      overlapsSlot(appointment, slot),
  );
}

function slotIsOccupied(slot: Slot, appointments: readonly Appointment[]): boolean {
  return appointments.some(
    (appointment) =>
      isOtherActive(appointment, slot) &&
      overlapsSlot(appointment, slot) &&
      (appointment.box === slot.box || appointment.professionalId === slot.professionalId),
  );
}

export function walkWaitlist(input: QueueInput): QueueStep[] {
  if (!input.slot.released) {
    return [];
  }
  const blocked = new Set(
    input.offers
      .filter((offer) => sameSlot(offer, input.slot.appointmentId) && offer.response !== null)
      .map((offer) => offer.patientId),
  );
  const ranked = sortWaitlist(
    input.waitlist.filter((entry) => entry.specialtyCode === input.slot.specialtyCode),
  );
  const steps: QueueStep[] = [];
  for (const entry of ranked) {
    if (blocked.has(entry.patientId)) {
      continue;
    }
    if (entry.centerId !== input.slot.centerId) {
      steps.push({ kind: "skipped", patientId: entry.patientId, reason: "other_center" });
      continue;
    }
    if (patientHasOverlap(entry.patientId, input.slot, input.appointments)) {
      steps.push({
        kind: "skipped",
        patientId: entry.patientId,
        reason: "overlapping_appointment",
      });
      continue;
    }
    steps.push({
      kind: "eligible",
      patientId: entry.patientId,
      priority: entry.priority,
      enrolledOn: entry.enrolledOn,
    });
  }
  return steps;
}

function selectedFrom(
  step: Extract<QueueStep, { kind: "eligible" }>,
  skipped: readonly SkippedPatient[],
): SelectedPatient {
  return {
    patientId: step.patientId,
    priority: step.priority,
    enrolledOn: step.enrolledOn,
    skipped: [...skipped],
  };
}

export function nextCandidate(input: QueueInput): NextCandidateResult {
  if (!input.slot.released) {
    return { outcome: "none", reason: "not_released", skipped: [] };
  }
  const open = input.offers.find(
    (offer) => sameSlot(offer, input.slot.appointmentId) && offer.response === null,
  );
  const skipped: SkippedPatient[] = [];
  for (const step of walkWaitlist(input)) {
    if (step.kind === "skipped") {
      skipped.push({ patientId: step.patientId, reason: step.reason });
      continue;
    }
    if (open && step.patientId !== open.patientId) {
      continue;
    }
    return { outcome: "found", ...selectedFrom(step, skipped) };
  }
  if (open) {
    const entry = input.waitlist.find((row) => row.patientId === open.patientId);
    if (entry) {
      return {
        outcome: "found",
        patientId: open.patientId,
        priority: entry.priority,
        enrolledOn: entry.enrolledOn,
        skipped,
      };
    }
  }
  return { outcome: "none", reason: "nobody_eligible", skipped };
}

function isEligible(step: QueueStep): step is Extract<QueueStep, { kind: "eligible" }> {
  return step.kind === "eligible";
}

function firstEligible(input: QueueInput): Extract<QueueStep, { kind: "eligible" }> | undefined {
  return walkWaitlist(input).find(isEligible);
}

function recoveredFrom(slot: Slot, entry: WaitlistEntry): RecoveredAppointment {
  return {
    startsAt: slot.startsAt,
    durationMinutes: slot.durationMinutes,
    professionalId: slot.professionalId,
    box: slot.box,
    specialtyCode: slot.specialtyCode,
    consultationTypeCode: slot.consultationTypeCode,
    patientId: entry.patientId,
    identifierTypeCode: entry.identifierTypeCode,
    status: "confirmada",
  };
}

export function recordOfferResponse(input: QueueInput & {
  patientId: string;
  response: "acepta" | "rechaza" | "no_contesta";
  at: string;
}): RecordOfferResult {
  const { slot, patientId, response, at } = input;
  if (!slot.released) {
    return { outcome: "rejected", reason: "not_released" };
  }

  const slotOffers = input.offers.filter((offer) => sameSlot(offer, slot.appointmentId));
  if (slotOffers.some((offer) => offer.response === "acepta")) {
    return { outcome: "rejected", reason: "already_answered" };
  }
  if (slotOffers.some((offer) => offer.patientId === patientId && offer.response !== null)) {
    return { outcome: "rejected", reason: "already_answered" };
  }

  const open = slotOffers.find((offer) => offer.response === null);
  if (open && open.patientId !== patientId) {
    return { outcome: "rejected", reason: "not_eligible" };
  }
  if (!open) {
    if (slotOffers.length > 0) {
      return { outcome: "rejected", reason: "not_eligible" };
    }
    if (firstEligible(input)?.patientId !== patientId) {
      return { outcome: "rejected", reason: "not_eligible" };
    }
  }

  if (response === "acepta" && slotIsOccupied(slot, input.appointments)) {
    return { outcome: "rejected", reason: "slot_occupied" };
  }

  const closed: Offer = { appointmentId: slot.appointmentId, patientId, response, at };
  const answered = open
    ? slotOffers.map((offer) => (offer.response === null ? closed : offer))
    : [...slotOffers, closed];
  const others = input.offers.filter((offer) => !sameSlot(offer, slot.appointmentId));

  if (response === "acepta") {
    const entry = input.waitlist.find(
      (row) =>
        row.patientId === patientId &&
        row.specialtyCode === slot.specialtyCode &&
        row.centerId === slot.centerId,
    );
    if (!entry) {
      return { outcome: "rejected", reason: "not_eligible" };
    }
    return {
      outcome: "recorded",
      offers: [...others, ...answered],
      recoveredAppointment: recoveredFrom(slot, entry),
      next: null,
    };
  }

  const answeredOffers: Offer[] = [...others, ...answered];
  const recordedInput: QueueInput = { ...input, offers: answeredOffers };
  const following = firstEligible(recordedInput);
  const offers: Offer[] = following
    ? [
        ...answeredOffers,
        {
          appointmentId: slot.appointmentId,
          patientId: following.patientId,
          response: null,
          at: null,
        },
      ]
    : answeredOffers;
  const queue = nextCandidate({ ...recordedInput, offers });
  const next =
    queue.outcome === "found"
      ? {
          patientId: queue.patientId,
          priority: queue.priority,
          enrolledOn: queue.enrolledOn,
          skipped: [...queue.skipped],
        }
      : null;
  return {
    outcome: "recorded",
    offers,
    recoveredAppointment: null,
    next,
  };
}
