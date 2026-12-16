import { type AppointmentStatus, type OfferResponse } from "./api.ts";

export const STATUS_LABEL: Record<AppointmentStatus, string> = {
  agendada: "Agendada",
  confirmada: "Confirmada",
  llego: "Llegó",
  atendida: "Atendida",
  cancelada: "Cancelada",
  no_asistio: "No asistió",
};

export const ACTION_LABEL: Record<AppointmentStatus, string> = {
  agendada: "Agendar",
  confirmada: "Confirmar",
  llego: "Llegó",
  atendida: "Atendida",
  cancelada: "Cancelar",
  no_asistio: "No asistió",
};

export function isPrimaryAction(status: AppointmentStatus): boolean {
  return status === "confirmada" || status === "llego" || status === "atendida";
}

export const OFFER_LABEL: Record<OfferResponse, string> = {
  acepta: "Acepta",
  rechaza: "Rechaza",
  no_contesta: "No contesta",
};

export function offerLabel(response: OfferResponse | null): string {
  return response ? OFFER_LABEL[response] : "Sin respuesta";
}

export function skipReason(reason: string): string {
  if (reason === "other_center") {
    return "otro centro";
  }
  if (reason === "overlapping_appointment") {
    return "ya tiene una cita a esa hora";
  }
  return reason;
}

export function dayLabel(date: string): string {
  if (date === "2026-12-16") {
    return "16 de diciembre";
  }
  if (date === "2026-12-17") {
    return "17 de diciembre";
  }
  if (date === "2026-12-18") {
    return "18 de diciembre";
  }
  return date;
}

export function timeOf(timestamp: string): string {
  return timestamp.slice(11, 16);
}

export function dayOf(timestamp: string): string {
  return timestamp.slice(0, 10);
}
