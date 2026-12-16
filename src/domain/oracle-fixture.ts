import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  APPOINTMENT_STATUSES,
  PRIORITIES,
  type Appointment,
  type AppointmentStatus,
  type AttendanceRecord,
  type Center,
  type OfficialCode,
  type Priority,
  type WaitlistEntry,
} from "./types.ts";

/**
 * Test-only reader for the read-only package. Production rules do not import it.
 */
const packageDir = join(dirname(fileURLToPath(import.meta.url)), "../../data/01_no_show");

function cell(row: readonly string[], index: number): string {
  const value = row[index];
  if (value === undefined) {
    throw new Error(`Missing column ${index}`);
  }
  return value;
}

function readTable(fileName: string, delimiter: string): string[][] {
  const text = readFileSync(join(packageDir, fileName), "utf8").replace(/^\uFEFF/, "");
  return text
    .split(/\r?\n/)
    .filter((line) => line.trim() !== "")
    .slice(1)
    .map((line) => line.split(delimiter).map((value) => value.trim()));
}

function asStatus(value: string): AppointmentStatus {
  if (!(APPOINTMENT_STATUSES as readonly string[]).includes(value)) {
    throw new Error(`Unknown status: ${value}`);
  }
  return value as AppointmentStatus;
}

function asPriority(value: string): Priority {
  if (!(PRIORITIES as readonly string[]).includes(value)) {
    throw new Error(`Unknown priority: ${value}`);
  }
  return value as Priority;
}

function asMinutes(value: string): number {
  if (!/^\d+$/.test(value)) {
    throw new Error(`Invalid duration: ${value}`);
  }
  return Number(value);
}

export type AcceptanceFile = {
  CA1: {
    cupo: { especialidad: string; centro_id: string; inicio: string };
    lista_espera: readonly {
      paciente_id: string;
      prioridad: Priority;
      fecha_ingreso: string;
    }[];
    esperado_orden: readonly string[];
  };
  CA2: {
    ofertas: readonly { paciente_id: string; respuesta: string }[];
    esperado_siguiente: string;
    esperado_ofertas_registradas: number;
  };
  CA3: {
    cita_inicio: string;
    cancelada_en: string;
    esperado_cupo_liberado: boolean;
  };
  CA4: {
    estado_actual: AppointmentStatus;
    intento: AppointmentStatus;
    esperado: string;
  };
  CA5: {
    paciente_id: string;
    fecha_referencia: string;
    esperado_riesgo_inasistencia: boolean;
    inasistencias_en_historial: readonly string[];
  };
  ejemplos_adicionales_con_los_archivos: {
    cupo_cardiologia: {
      cita_id: string;
      si_se_cancela_antes_de: string;
      esperado_primero: string;
      esperado_segundo: string;
      nota: string;
    };
    cupo_dermatologia: {
      cita_id: string;
      si_se_cancela_antes_de: string;
      esperado_primero: string;
      nota: string;
    };
  };
};

export function readAcceptance(): AcceptanceFile {
  const parsed: unknown = JSON.parse(
    readFileSync(join(packageDir, "ejemplos_aceptacion.json"), "utf8"),
  );
  return parsed as AcceptanceFile;
}

export function readAgenda(): Appointment[] {
  return readTable("agenda.csv", ",").map((row) => ({
    id: cell(row, 0),
    startsAt: cell(row, 1),
    durationMinutes: asMinutes(cell(row, 2)),
    professionalId: cell(row, 3),
    box: cell(row, 4),
    specialtyCode: cell(row, 6),
    consultationTypeCode: cell(row, 7),
    patientId: cell(row, 8),
    identifierTypeCode: cell(row, 9),
    status: asStatus(cell(row, 10)),
  }));
}

export function readWaitlist(): WaitlistEntry[] {
  return readTable("lista_espera.csv", ",").map((row) => ({
    patientId: cell(row, 0),
    identifierTypeCode: cell(row, 1),
    specialtyCode: cell(row, 3),
    priority: asPriority(cell(row, 4)),
    enrolledOn: cell(row, 5),
    centerId: cell(row, 6),
  }));
}

export function readHistory(): AttendanceRecord[] {
  return readTable("historial_asistencia.csv", ",").map((row) => ({
    patientId: cell(row, 0),
    on: cell(row, 1),
    status: cell(row, 2),
  }));
}

export function readCenters(): Center[] {
  return readTable("centros.csv", ",").map((row) => ({
    id: cell(row, 0),
    name: cell(row, 1),
    deisCode: cell(row, 2),
    regionCode: cell(row, 3),
    communeCode: cell(row, 4),
  }));
}

export function readOfficialCatalog(fileName: string): OfficialCode[] {
  return readTable(`codigos_n231/${fileName}`, ";").map((row) => ({
    code: cell(row, 0),
    value: cell(row, 1),
  }));
}

export function readSourceSpecialtyLabels(): { code: string; label: string }[] {
  const fromAgenda = readTable("agenda.csv", ",").map((row) => ({
    code: cell(row, 6),
    label: cell(row, 5),
  }));
  const fromWaitlist = readTable("lista_espera.csv", ",").map((row) => ({
    code: cell(row, 3),
    label: cell(row, 2),
  }));
  return [...fromAgenda, ...fromWaitlist];
}
