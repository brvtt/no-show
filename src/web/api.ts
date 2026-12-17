export const DAYS = ["2026-12-16", "2026-12-17", "2026-12-18"] as const;

export type Day = (typeof DAYS)[number];

export type AppointmentStatus =
  | "agendada"
  | "confirmada"
  | "llego"
  | "atendida"
  | "cancelada"
  | "no_asistio";

export type Appointment = {
  id: string;
  fechaHora: string;
  duracionMin: number;
  profesionalId: string;
  box: string;
  especialidadCodigo: string;
  especialidad: string;
  tipoConsultaCodigo: string;
  tipoConsulta: string;
  pacienteId: string;
  tipoIdentificador: string;
  estado: AppointmentStatus;
  riesgo: boolean;
  liberado: boolean;
  acciones: AppointmentStatus[];
  origenCitaId: string | null;
};

export type CenterLabel = {
  id: string;
  nombre: string;
  region: string;
  comuna: string;
};

export type Skip = {
  pacienteId: string;
  motivo: string;
  centro?: CenterLabel;
};

export type Candidate = {
  pacienteId: string | null;
  prioridad: string | null;
  fechaIngreso: string | null;
  saltos: Skip[];
};

export type OfferResponse = "acepta" | "rechaza" | "no_contesta";

export class ApiError extends Error {}

const NETWORK_MESSAGE = "No se pudo conectar con el servidor.";
const UNREADABLE_MESSAGE = "La respuesta no se pudo leer.";

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, init);
  } catch {
    throw new ApiError(NETWORK_MESSAGE);
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new ApiError(UNREADABLE_MESSAGE);
  }
  if (!response.ok) {
    const message =
      typeof body === "object" && body !== null && "error" in body && typeof body.error === "string"
        ? body.error
        : "No se pudo completar la acción";
    throw new ApiError(message);
  }
  return body as T;
}

export function loadClock(): Promise<{ en: string }> {
  return requestJson("/api/reloj");
}

export function saveClock(en: string): Promise<{ en: string }> {
  return requestJson("/api/reloj", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ en }),
  });
}

export function loadAgenda(date: Day): Promise<{ citas: Appointment[]; centro: CenterLabel | null }> {
  return requestJson(`/api/agenda?fecha=${date}`);
}

export type Reminder = {
  citaId: string;
  pacienteId: string;
  fechaHora: string;
  estado: "agendada" | "confirmada";
  especialidad: string;
};

export function loadReminders(en: string): Promise<{ recordatorios: Reminder[] }> {
  return requestJson(`/api/recordatorios?en=${encodeURIComponent(en)}`);
}

export type PanelOffer = {
  citaId: string;
  pacienteId: string;
  respuesta: OfferResponse | null;
  en: string | null;
  fechaHora: string | null;
  citaRecuperadaId: string | null;
};

export type Panel = {
  liberados: number;
  recuperados: number;
  ofertas: PanelOffer[];
};

export function loadPanel(): Promise<Panel> {
  return requestJson("/api/panel");
}

export function transitionAppointment(
  id: string,
  estado: AppointmentStatus,
  en: string,
): Promise<{ estado: AppointmentStatus; liberado: boolean }> {
  return requestJson(`/api/citas/${id}/transiciones`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ estado, en }),
  });
}

export function loadCandidate(id: string, en: string): Promise<Candidate> {
  return requestJson(`/api/citas/${id}/siguiente?en=${encodeURIComponent(en)}`);
}

export function resetDemo(): Promise<{ en: string }> {
  return requestJson("/api/demo/reinicio", { method: "POST" });
}

export function recordOffer(input: {
  citaId: string;
  pacienteId: string;
  respuesta: OfferResponse;
  en: string;
}): Promise<unknown> {
  return requestJson("/api/ofertas", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
}
