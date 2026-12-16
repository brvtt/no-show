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

export function shortDay(date: string): string {
  if (date === "2026-12-16") {
    return "16 dic";
  }
  if (date === "2026-12-17") {
    return "17 dic";
  }
  if (date === "2026-12-18") {
    return "18 dic";
  }
  return date;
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

export function appointmentNote(
  appointment: { id: string; origenCitaId: string | null },
  all: readonly { id: string; origenCitaId: string | null }[],
): string | null {
  if (appointment.origenCitaId) {
    return `Recuperada de ${appointment.origenCitaId}`;
  }
  const child = all.find((item) => item.origenCitaId === appointment.id);
  return child ? `Recuperada en ${child.id}` : null;
}

export function confirmTransition(status: AppointmentStatus, patientId: string, citaId: string): {
  title: string;
  body: string;
} {
  if (status === "cancelada") {
    return {
      title: "Cancelar cita",
      body: `¿Cancelas la cita de ${patientId} (${citaId})? Si faltan 60 minutos o más, el cupo se libera. Si faltan menos, queda cancelada y no se ofrece.`,
    };
  }
  if (status === "no_asistio") {
    return {
      title: "Marcar inasistencia",
      body: `¿Marcas que ${patientId} no asistió a ${citaId}? Esa acción no libera el cupo.`,
    };
  }
  if (status === "confirmada") {
    return {
      title: "Confirmar cita",
      body: `¿Confirmas la cita de ${patientId} (${citaId})?`,
    };
  }
  if (status === "llego") {
    return {
      title: "Marcar llegada",
      body: `¿Marcas que ${patientId} llegó a ${citaId}?`,
    };
  }
  return {
    title: "Marcar atendida",
    body: `¿Marcas la cita de ${patientId} (${citaId}) como atendida?`,
  };
}

export function confirmOffer(response: OfferResponse, patientId: string, citaId: string): { title: string; body: string } {
  if (response === "acepta") {
    return {
      title: "Aceptar cupo",
      body: `¿${patientId} acepta el cupo de ${citaId}? Se crea una cita nueva, confirmada, con el mismo profesional, box y hora. Esa oferta no se puede volver a responder.`,
    };
  }
  if (response === "rechaza") {
    return {
      title: "Rechazar cupo",
      body: `¿${patientId} rechaza el cupo de ${citaId}? La respuesta queda registrada y el cupo pasa a la siguiente persona.`,
    };
  }
  return {
    title: "Sin respuesta",
    body: `¿${patientId} no contesta el cupo de ${citaId}? La respuesta queda registrada y el cupo pasa a la siguiente persona.`,
  };
}

export function professionalLabel(id: string): string {
  const match = /^PROF-(\d+)$/.exec(id);
  const number = match?.[1];
  return number ? `Profesional ${number}` : id;
}
