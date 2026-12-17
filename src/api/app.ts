import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { Clock } from "./clock.ts";
import {
  countRecovered,
  countReleased,
  getAppointment,
  getCenter,
  insertRecoveredAppointment,
  listAppointments,
  listAppointmentsOn,
  listHistory,
  listOffers,
  listWaitlistBySpecialty,
  nextAppointmentId,
  officialLabel,
  persistSlotOffers,
  resetPackage,
  saveTransition,
  transaction,
  waitlistCenterId,
  type StoredAppointment,
} from "../db/database.ts";
import type { DatabaseSync } from "node:sqlite";
import { listReminders } from "../domain/reminders.ts";
import { hasNoShowRisk } from "../domain/risk.ts";
import { assertDate, REFERENCE_AT, toEpochMinutes } from "../domain/time.ts";
import { legalTargets, transitionAppointment } from "../domain/transition.ts";
import {
  AGENDA_CENTER_ID,
  APPOINTMENT_STATUSES,
  type AppointmentStatus,
  type OfferResponse,
  type Slot,
} from "../domain/types.ts";
import { nextCandidate, recordOfferResponse } from "../domain/waitlist.ts";

export const BODY_LIMIT = 32 * 1024;
const APPOINTMENT_ID = /^CIT-\d{4}$/;
const PATIENT_ID = /^PAC-\d{3}$/;
const OFFER_RESPONSES = ["acepta", "rechaza", "no_contesta"] as const;

const REJECTION_TEXT: Record<string, string> = {
  illegal_transition: "Transición no permitida",
  already_answered: "La oferta ya fue respondida",
  not_eligible: "La persona no es la siguiente",
  not_released: "El cupo no está liberado",
  slot_occupied: "El cupo ya está ocupado",
};

export class HttpError extends Error {
  readonly status: 400 | 404 | 409;

  constructor(status: 400 | 404 | 409, message: string) {
    super(message);
    this.status = status;
  }
}

export type AccessLog = {
  method: string;
  path: string;
  status: number;
  durationMs: number;
};

type Dependencies = {
  db: DatabaseSync;
  clock: Clock;
  log?: (entry: AccessLog) => void;
  reportError?: (error: unknown) => void;
};

export function createApp(dependencies: Dependencies): Hono {
  const { db, clock } = dependencies;
  const log = dependencies.log ?? (() => undefined);
  const reportError = dependencies.reportError ?? ((error: unknown) => console.error(error));
  const app = new Hono();

  app.onError((error, context) => {
    if (error instanceof HttpError) {
      return context.json({ error: error.message }, error.status);
    }
    reportError(error);
    return context.json({ error: "Error interno" }, 500);
  });

  app.notFound((context) => context.json({ error: "Ruta no encontrada" }, 404));

  app.use("*", async (context, next) => {
    // Wall time for the access log. The demo clock is a separate value.
    const started = Date.now();
    await next();
    log({
      method: context.req.method,
      path: context.req.path,
      status: context.res.status,
      durationMs: Date.now() - started,
    });
  });

  app.use("*", async (context, next) => {
    await next();
    context.header("X-Content-Type-Options", "nosniff");
    context.header("Referrer-Policy", "strict-origin-when-cross-origin");
    context.header("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
  });

  app.use(
    "*",
    bodyLimit({
      maxSize: BODY_LIMIT,
      onError: (context) => context.json({ error: "Cuerpo inválido" }, 400),
    }),
  );

  app.get("/api/reloj", (context) => context.json({ en: clock.now() }));

  app.put("/api/reloj", async (context) => {
    const fields = await readJson(context, ["en"]);
    const at = parseTimestamp(requireText(fields, "en"));
    clock.set(at);
    return context.json({ en: clock.now() });
  });

  app.get("/api/agenda", (context) => {
    const date = parseDate(context.req.query("fecha"));
    const history = listHistory(db);
    const appointments = listAppointments(db);
    const citas = listAppointmentsOn(db, date).map((appointment) => ({
      id: appointment.id,
      fechaHora: appointment.startsAt,
      duracionMin: appointment.durationMinutes,
      profesionalId: appointment.professionalId,
      box: appointment.box,
      especialidadCodigo: appointment.specialtyCode,
      especialidad: label(db, "specialty", appointment.specialtyCode),
      tipoConsultaCodigo: appointment.consultationTypeCode,
      tipoConsulta: label(db, "consultation", appointment.consultationTypeCode),
      pacienteId: appointment.patientId,
      tipoIdentificador: appointment.identifierTypeCode,
      estado: appointment.status,
      riesgo: hasNoShowRisk({
        patientId: appointment.patientId,
        history,
        appointments,
      }),
      liberado: appointment.released,
      acciones: legalTargets(appointment.status),
      origenCitaId: appointment.originAppointmentId,
    }));
    return context.json({ citas, centro: centerJson(db, AGENDA_CENTER_ID) });
  });

  app.post("/api/citas/:id/transiciones", async (context) => {
    const id = parseAppointmentId(context.req.param("id"));
    const fields = await readJson(context, ["estado", "en"]);
    const to = parseStatus(requireText(fields, "estado"));
    const at = resolveAt(fields["en"], clock, "Cuerpo inválido");
    const appointment = requireAppointment(db, id);
    const result = transitionAppointment({
      appointmentId: appointment.id,
      status: appointment.status,
      to,
      startsAt: appointment.startsAt,
      at,
    });
    if (result.outcome === "rejected") {
      throw new HttpError(409, rejectionText(result.reason));
    }
    saveTransition(db, appointment.id, result.status, result.released);
    return context.json({ estado: result.status, liberado: result.released });
  });

  app.get("/api/citas/:id/siguiente", (context) => {
    const id = parseAppointmentId(context.req.param("id"));
    // The queue does not depend on the clock. The parameter is still checked
    // so a bad `en` fails here instead of reaching the domain.
    resolveAt(context.req.query("en"), clock, "Solicitud inválida");
    const appointment = requireAppointment(db, id);
    const candidate = nextCandidate(queueFor(db, appointment));
    if (candidate.outcome === "none") {
      return context.json(emptyCandidate());
    }
    return context.json(candidateJson(db, appointment.specialtyCode, candidate));
  });

  app.post("/api/ofertas", async (context) => {
    const fields = await readJson(context, ["citaId", "pacienteId", "respuesta", "en"]);
    const appointmentId = parseAppointmentId(requireText(fields, "citaId"));
    const patientId = parsePatientId(requireText(fields, "pacienteId"));
    const response = parseOfferResponse(requireText(fields, "respuesta"));
    const at = resolveAt(fields["en"], clock, "Cuerpo inválido");
    const appointment = requireAppointment(db, appointmentId);
    const before = listOffers(db);
    const result = recordOfferResponse({
      ...queueFor(db, appointment),
      offers: before,
      patientId,
      response,
      at,
    });
    if (result.outcome === "rejected") {
      throw new HttpError(409, rejectionText(result.reason));
    }
    let recoveredId: string | null = null;
    transaction(db, () => {
      persistSlotOffers(db, appointment.id, before, result.offers);
      if (result.recoveredAppointment) {
        recoveredId = nextAppointmentId(db);
        insertRecoveredAppointment(db, recoveredId, result.recoveredAppointment, appointment.id);
      }
    });
    return context.json({
      citaId: appointment.id,
      pacienteId: patientId,
      respuesta: response,
      en: at,
      siguiente: result.next ? candidateJson(db, appointment.specialtyCode, result.next) : null,
      citaRecuperada: recoveredId
        ? {
            id: recoveredId,
            fechaHora: result.recoveredAppointment?.startsAt,
            pacienteId: result.recoveredAppointment?.patientId,
            estado: "confirmada",
          }
        : null,
    });
  });

  app.post("/api/demo/reinicio", (context) => {
    resetPackage(db);
    clock.set(REFERENCE_AT);
    return context.json({ en: clock.now() });
  });

  app.get("/api/panel", (context) => {
    const appointments = listAppointments(db);
    const recoveredByOrigin = new Map<string, string>();
    for (const row of appointments) {
      if (row.originAppointmentId) {
        recoveredByOrigin.set(row.originAppointmentId, row.id);
      }
    }
    const byId = new Map(appointments.map((row) => [row.id, row]));
    const ofertas = listOffers(db).map((offer) => ({
      citaId: offer.appointmentId,
      pacienteId: offer.patientId,
      respuesta: offer.response,
      en: offer.at,
      fechaHora: byId.get(offer.appointmentId)?.startsAt ?? null,
      citaRecuperadaId: offer.response === "acepta" ? (recoveredByOrigin.get(offer.appointmentId) ?? null) : null,
    }));
    return context.json({
      liberados: countReleased(db),
      recuperados: countRecovered(db),
      ofertas,
    });
  });

  app.get("/api/recordatorios", (context) => {
    const at = resolveAt(context.req.query("en"), clock, "Solicitud inválida");
    const appointments = listAppointments(db);
    const byId = new Map(appointments.map((appointment) => [appointment.id, appointment]));
    const recordatorios = listReminders({
      appointments,
      history: listHistory(db),
      at,
    }).map((reminder) => {
      const appointment = byId.get(reminder.appointmentId);
      return {
        citaId: reminder.appointmentId,
        pacienteId: reminder.patientId,
        fechaHora: reminder.startsAt,
        estado: reminder.status,
        especialidad: appointment
          ? label(db, "specialty", appointment.specialtyCode)
          : reminder.appointmentId,
      };
    });
    return context.json({ recordatorios });
  });

  return app;
}

function queueFor(db: DatabaseSync, appointment: StoredAppointment) {
  return {
    slot: toSlot(appointment),
    waitlist: listWaitlistBySpecialty(db, appointment.specialtyCode),
    appointments: listAppointments(db),
    offers: listOffers(db),
  };
}

function toSlot(appointment: StoredAppointment): Slot {
  return {
    appointmentId: appointment.id,
    specialtyCode: appointment.specialtyCode,
    centerId: AGENDA_CENTER_ID,
    startsAt: appointment.startsAt,
    durationMinutes: appointment.durationMinutes,
    professionalId: appointment.professionalId,
    box: appointment.box,
    consultationTypeCode: appointment.consultationTypeCode,
    released: appointment.released,
  };
}

function requireAppointment(db: DatabaseSync, id: string): StoredAppointment {
  const appointment = getAppointment(db, id);
  if (!appointment) {
    throw new HttpError(404, "Cita no encontrada");
  }
  return appointment;
}

function candidateJson(
  db: DatabaseSync,
  specialtyCode: string,
  candidate: {
    patientId: string;
    priority: string;
    enrolledOn: string;
    skipped: readonly { patientId: string; reason: string }[];
  },
) {
  return {
    pacienteId: candidate.patientId,
    prioridad: candidate.priority,
    fechaIngreso: candidate.enrolledOn,
    saltos: candidate.skipped.map((skip) => {
      const row: {
        pacienteId: string;
        motivo: string;
        centro?: ReturnType<typeof centerJson>;
      } = {
        pacienteId: skip.patientId,
        motivo: skip.reason,
      };
      if (skip.reason !== "other_center") {
        return row;
      }
      const centerId = waitlistCenterId(db, skip.patientId, specialtyCode);
      if (!centerId) {
        return row;
      }
      const centro = centerJson(db, centerId);
      return centro ? { ...row, centro } : row;
    }),
  };
}

function centerJson(db: DatabaseSync, id: string) {
  const center = getCenter(db, id);
  if (!center) {
    return null;
  }
  return {
    id: center.id,
    nombre: center.name,
    region: label(db, "region", center.regionCode),
    comuna: label(db, "commune", center.communeCode),
  };
}

function label(
  db: DatabaseSync,
  catalog: "specialty" | "consultation" | "region" | "commune",
  code: string,
): string {
  return officialLabel(db, catalog, code) ?? code;
}

function emptyCandidate() {
  return { pacienteId: null, prioridad: null, fechaIngreso: null, saltos: [] };
}

async function readJson(
  context: { req: { json: () => Promise<unknown> } },
  keys: readonly string[],
): Promise<Record<string, string | undefined>> {
  let parsed: unknown;
  try {
    parsed = await context.req.json();
  } catch {
    throw new HttpError(400, "Cuerpo inválido");
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new HttpError(400, "Cuerpo inválido");
  }
  const record = parsed as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (!keys.includes(key)) {
      throw new HttpError(400, "Cuerpo inválido");
    }
  }
  const fields: Record<string, string | undefined> = {};
  for (const key of keys) {
    if (!(key in record)) {
      fields[key] = undefined;
      continue;
    }
    const value = record[key];
    if (typeof value !== "string") {
      throw new HttpError(400, "Cuerpo inválido");
    }
    fields[key] = value;
  }
  return fields;
}

function requireText(fields: Record<string, string | undefined>, key: string): string {
  const value = fields[key];
  if (value === undefined || value === "") {
    throw new HttpError(400, "Cuerpo inválido");
  }
  return value;
}

function parseAppointmentId(value: string | undefined): string {
  if (value === undefined || !APPOINTMENT_ID.test(value)) {
    throw new HttpError(400, "Solicitud inválida");
  }
  return value;
}

function parsePatientId(value: string): string {
  if (!PATIENT_ID.test(value)) {
    throw new HttpError(400, "Cuerpo inválido");
  }
  return value;
}

function parseStatus(value: string): AppointmentStatus {
  if (!(APPOINTMENT_STATUSES as readonly string[]).includes(value)) {
    throw new HttpError(400, "Cuerpo inválido");
  }
  return value as AppointmentStatus;
}

function parseOfferResponse(value: string): OfferResponse {
  if (!(OFFER_RESPONSES as readonly string[]).includes(value)) {
    throw new HttpError(400, "Cuerpo inválido");
  }
  return value as OfferResponse;
}

function parseDate(value: string | undefined): string {
  if (value === undefined) {
    throw new HttpError(400, "Solicitud inválida");
  }
  try {
    assertDate(value);
  } catch {
    throw new HttpError(400, "Solicitud inválida");
  }
  return value;
}

function parseTimestamp(value: string): string {
  try {
    toEpochMinutes(value);
  } catch {
    throw new HttpError(400, "Cuerpo inválido");
  }
  return value;
}

function resolveAt(
  value: string | undefined,
  clock: Clock,
  invalid: "Cuerpo inválido" | "Solicitud inválida",
): string {
  if (value === undefined || value === "") {
    return clock.now();
  }
  try {
    toEpochMinutes(value);
  } catch {
    throw new HttpError(400, invalid);
  }
  return value;
}

function rejectionText(reason: string): string {
  return REJECTION_TEXT[reason] ?? "Solicitud rechazada";
}
