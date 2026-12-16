import { describe, expect, it } from "vitest";
import { createApp, type AccessLog } from "./app.ts";
import { createClock, type Clock } from "./clock.ts";
import { listOffers, loadPackage, openMemoryDatabase } from "../db/database.ts";
import { readAcceptance } from "../domain/oracle-fixture.ts";
import { legalTargets } from "../domain/transition.ts";
import { type AppointmentStatus } from "../domain/types.ts";
import { REFERENCE_AT } from "../domain/time.ts";
import type { Hono } from "hono";

type AgendaBody = {
  citas: {
    id: string;
    estado: string;
    box: string;
    fechaHora: string;
    profesionalId: string;
    pacienteId: string;
    riesgo: boolean;
    origenCitaId: string | null;
  }[];
};

type CandidateBody = {
  pacienteId: string | null;
  saltos: {
    pacienteId: string;
    motivo: string;
    centro?: { id: string; comuna: string; region: string };
  }[];
};

function build(clock: Clock = createClock(REFERENCE_AT)) {
  const db = openMemoryDatabase();
  loadPackage(db);
  const logs: AccessLog[] = [];
  const reported: unknown[] = [];
  const app = createApp({
    db,
    clock,
    log: (entry) => logs.push(entry),
    reportError: (error) => reported.push(error),
  });
  return { db, app, clock, logs, reported };
}

async function postJson(app: Hono, path: string, body: unknown): Promise<Response> {
  return app.request(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("appointment API", () => {
  it("does not release CIT-0068 when it is cancelled at 09:30", async () => {
    const { app, db } = build();
    const example = readAcceptance().CA3;
    const response = await postJson(app, "/api/citas/CIT-0068/transiciones", {
      estado: "cancelada",
      en: example.cancelada_en,
    });

    expect(example.cita_inicio).toBe("2026-12-17 10:00");
    expect(example.esperado_cupo_liberado).toBe(false);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ estado: "cancelada", liberado: false });

    const next = await app.request("/api/citas/CIT-0068/siguiente");
    expect(next.status).toBe(200);
    await expect(next.json()).resolves.toMatchObject({ pacienteId: null, saltos: [] });
    expect(listOffers(db)).toHaveLength(0);
  });

  it("rejects no_asistio from atendida", async () => {
    const { app } = build();
    const example = readAcceptance().CA4;
    const response = await postJson(app, "/api/citas/CIT-0001/transiciones", {
      estado: example.intento,
      en: REFERENCE_AT,
    });

    expect(example.estado_actual).toBe("atendida");
    expect(example.esperado).toBe("rechazado");
    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({ error: "Transición no permitida" });

    const agenda = await app.request("/api/agenda?fecha=2026-12-16");
    const body = (await agenda.json()) as AgendaBody;
    expect(body.citas.find((row) => row.id === "CIT-0001")?.estado).toBe("atendida");
  });

  it("exposes legal actions and does not release cancellations loaded from the file", async () => {
    const { app } = build();
    const response = await app.request("/api/agenda?fecha=2026-12-16");
    const body = (await response.json()) as {
      citas: { estado: AppointmentStatus; liberado: boolean; acciones: AppointmentStatus[] }[];
    };

    expect(response.status).toBe(200);
    expect(body.citas.length).toBeGreaterThan(0);
    for (const cita of body.citas) {
      expect(cita.liberado).toBe(false);
      expect(cita.acciones).toEqual([...legalTargets(cita.estado)]);
    }
    expect(body.citas.find((cita) => cita.estado === "atendida")?.acciones).toEqual([]);
  });

  it("rejects an unknown field and a status outside the list", async () => {
    const { app } = build();
    const extra = await postJson(app, "/api/citas/CIT-0001/transiciones", {
      estado: "cancelada",
      nota: "no",
    });
    const unknown = await postJson(app, "/api/citas/CIT-0001/transiciones", {
      estado: "llegó",
    });

    const injected = await app.request("/api/agenda?fecha=2026-12-16%27%20OR%201%3D1");

    expect(extra.status).toBe(400);
    expect(unknown.status).toBe(400);
    expect(injected.status).toBe(400);
    await expect(extra.json()).resolves.toEqual({ error: "Cuerpo inválido" });
    await expect(unknown.json()).resolves.toEqual({ error: "Cuerpo inválido" });
  });

  it("inserts the offer on the response and fills the next null once", async () => {
    const { app, db } = build();
    const example = readAcceptance().ejemplos_adicionales_con_los_archivos.cupo_cardiologia;
    const released = await postJson(app, `/api/citas/${example.cita_id}/transiciones`, {
      estado: "cancelada",
      en: example.si_se_cancela_antes_de,
    });
    expect(released.status).toBe(200);

    const before = await app.request(`/api/citas/${example.cita_id}/siguiente`);
    const candidate = (await before.json()) as CandidateBody;
    expect(candidate.pacienteId).toBe(example.esperado_primero);
    expect(candidate.saltos).toContainEqual(
      expect.objectContaining({ pacienteId: "PAC-070", motivo: "other_center" }),
    );
    expect(candidate.saltos.find((skip) => skip.pacienteId === "PAC-070")).toMatchObject({
      centro: { id: "CEN-02", comuna: "Ñuñoa", region: "Metropolitana de Santiago" },
    });
    expect(listOffers(db)).toHaveLength(0);

    const rejected = await postJson(app, "/api/ofertas", {
      citaId: example.cita_id,
      pacienteId: example.esperado_primero,
      respuesta: "rechaza",
      en: example.si_se_cancela_antes_de,
    });
    expect(rejected.status).toBe(200);
    const firstOffers = listOffers(db);
    expect(firstOffers).toEqual([
      {
        appointmentId: example.cita_id,
        patientId: "PAC-022",
        response: "rechaza",
        at: example.si_se_cancela_antes_de,
      },
      {
        appointmentId: example.cita_id,
        patientId: "PAC-014",
        response: null,
        at: null,
      },
    ]);

    const again = await app.request(`/api/citas/${example.cita_id}/siguiente`);
    expect(again.status).toBe(200);
    expect(listOffers(db)).toHaveLength(2);

    const filled = await postJson(app, "/api/ofertas", {
      citaId: example.cita_id,
      pacienteId: "PAC-014",
      respuesta: "rechaza",
      en: "2026-12-17 09:05",
    });
    expect(filled.status).toBe(200);
    const offers = listOffers(db);
    expect(offers.filter((offer) => offer.patientId === "PAC-022")).toEqual([firstOffers[0]]);
    expect(offers.filter((offer) => offer.patientId === "PAC-014")).toEqual([
      {
        appointmentId: example.cita_id,
        patientId: "PAC-014",
        response: "rechaza",
        at: "2026-12-17 09:05",
      },
    ]);
    expect(offers.length).toBeGreaterThanOrEqual(2);

    const duplicate = await postJson(app, "/api/ofertas", {
      citaId: example.cita_id,
      pacienteId: "PAC-022",
      respuesta: "acepta",
      en: "2026-12-17 09:06",
    });
    expect(duplicate.status).toBe(409);
    expect(listOffers(db).find((offer) => offer.patientId === "PAC-022")?.response).toBe("rechaza");
  });

  it("returns 404 for an unknown appointment and does not offer a pre-cancelled slot", async () => {
    const { app, db } = build();
    const missing = await app.request("/api/citas/CIT-9999/siguiente");
    const loaded = await app.request("/api/citas/CIT-0052/siguiente");
    const panel = await app.request("/api/panel");

    expect(missing.status).toBe(404);
    await expect(missing.json()).resolves.toEqual({ error: "Cita no encontrada" });
    expect(loaded.status).toBe(200);
    await expect(loaded.json()).resolves.toMatchObject({ pacienteId: null });
    await expect(panel.json()).resolves.toMatchObject({ liberados: 0, recuperados: 0, ofertas: [] });
    expect(listOffers(db)).toHaveLength(0);
  });

  it("skips the overlapping dermatology patient", async () => {
    const { app } = build();
    const example = readAcceptance().ejemplos_adicionales_con_los_archivos.cupo_dermatologia;
    const released = await postJson(app, `/api/citas/${example.cita_id}/transiciones`, {
      estado: "cancelada",
      en: example.si_se_cancela_antes_de,
    });
    const next = await app.request(`/api/citas/${example.cita_id}/siguiente`);
    const body = (await next.json()) as CandidateBody;

    expect(released.status).toBe(200);
    expect(body.pacienteId).toBe(example.esperado_primero);
    expect(body.saltos).toContainEqual({
      pacienteId: "PAC-060",
      motivo: "overlapping_appointment",
    });
  });

  it("creates a confirmed appointment when the offer is accepted", async () => {
    const { app } = build();
    const before = (await (await app.request("/api/agenda?fecha=2026-12-17")).json()) as AgendaBody;
    const original = before.citas.find((row) => row.id === "CIT-0068");
    if (!original) {
      throw new Error("Missing CIT-0068");
    }
    await postJson(app, "/api/citas/CIT-0068/transiciones", {
      estado: "cancelada",
      en: "2026-12-17 09:00",
    });
    const accepted = await postJson(app, "/api/ofertas", {
      citaId: "CIT-0068",
      pacienteId: "PAC-022",
      respuesta: "acepta",
      en: "2026-12-17 09:00",
    });
    expect(accepted.status).toBe(200);
    const payload = (await accepted.json()) as {
      citaRecuperada: { id: string; fechaHora: string; pacienteId: string; estado: string };
    };

    const after = (await (await app.request("/api/agenda?fecha=2026-12-17")).json()) as AgendaBody;
    const cancelled = after.citas.find((row) => row.id === "CIT-0068");
    const recovered = after.citas.find((row) => row.id === payload.citaRecuperada.id);
    expect(cancelled).toMatchObject({ estado: "cancelada", box: original.box });
    expect(recovered).toMatchObject({
      estado: "confirmada",
      pacienteId: "PAC-022",
      fechaHora: original.fechaHora,
      box: original.box,
      profesionalId: original.profesionalId,
      origenCitaId: "CIT-0068",
    });
    expect(cancelled).toMatchObject({ origenCitaId: null });
    const panelBody = (await (await app.request("/api/panel")).json()) as {
      ofertas: { citaId: string; respuesta: string; citaRecuperadaId: string | null }[];
    };
    expect(panelBody.ofertas.find((offer) => offer.respuesta === "acepta")).toMatchObject({
      citaId: "CIT-0068",
      citaRecuperadaId: payload.citaRecuperada.id,
    });

    const panel = (await (await app.request("/api/panel")).json()) as {
      liberados: number;
      recuperados: number;
    };
    expect(panel.liberados).toBe(1);
    expect(panel.recuperados).toBe(1);
  });

  it("reloads the package and the reference clock when the demo is reset", async () => {
    const { app } = build();
    await postJson(app, "/api/citas/CIT-0068/transiciones", {
      estado: "cancelada",
      en: "2026-12-17 09:00",
    });
    await postJson(app, "/api/ofertas", {
      citaId: "CIT-0068",
      pacienteId: "PAC-022",
      respuesta: "acepta",
      en: "2026-12-17 09:00",
    });
    await app.request("/api/reloj", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ en: "2026-12-17 09:30" }),
    });

    const reset = await app.request("/api/demo/reinicio", { method: "POST" });
    const agenda = (await (await app.request("/api/agenda?fecha=2026-12-17")).json()) as AgendaBody;
    const panel = (await (await app.request("/api/panel")).json()) as { liberados: number; ofertas: unknown[] };

    expect(reset.status).toBe(200);
    await expect(reset.json()).resolves.toEqual({ en: REFERENCE_AT });
    expect(agenda.citas).toHaveLength(51);
    expect(agenda.citas.find((row) => row.id === "CIT-0068")).toMatchObject({
      estado: "confirmada",
      origenCitaId: null,
    });
    expect(panel).toMatchObject({ liberados: 0, ofertas: [] });
  });

  it("marks PAC-052 on the reference day and lists that visit as a reminder", async () => {
    const { app } = build();
    const agenda = (await (await app.request("/api/agenda?fecha=2026-12-16")).json()) as AgendaBody;
    const reminders = (await (await app.request("/api/recordatorios?en=2026-12-16%2012:00")).json()) as {
      recordatorios: { citaId: string; pacienteId: string; fechaHora: string; especialidad: string }[];
    };

    expect(agenda.citas.find((row) => row.pacienteId === "PAC-052")?.riesgo).toBe(true);
    expect(reminders.recordatorios[0]).toMatchObject({
      pacienteId: expect.any(String),
      fechaHora: expect.any(String),
    });
    expect(reminders.recordatorios.map((row) => row.citaId)).toContain("CIT-0049");
    const first = reminders.recordatorios[0];
    const pac052 = reminders.recordatorios.find((row) => row.citaId === "CIT-0049");
    if (!first || !pac052) {
      throw new Error("Missing reminder");
    }
    expect(first.fechaHora <= pac052.fechaHora).toBe(true);
    expect(pac052).toMatchObject({ especialidad: "Cardiología" });
  });

  it("shows official N°231 names on the agenda and the center", async () => {
    const { app } = build();
    const agenda = (await (await app.request("/api/agenda?fecha=2026-12-16")).json()) as {
      centro: { id: string; nombre: string; region: string; comuna: string };
      citas: { especialidadCodigo: string; especialidad: string; tipoConsulta: string }[];
    };
    const mentalHealth = agenda.citas.find((row) => row.especialidadCodigo === "48");

    expect(agenda.centro).toMatchObject({
      id: "CEN-01",
      region: "Metropolitana de Santiago",
      comuna: "Providencia",
    });
    expect(agenda.citas.find((row) => row.especialidadCodigo === "3")?.especialidad).toBe("Cardiología");
    expect(mentalHealth?.especialidad).toBe("Psiquiatría Adulto");
    expect(mentalHealth?.especialidad).not.toBe("Salud mental");
    expect(["Primera consulta", "Consulta de seguimiento"]).toContain(agenda.citas[0]?.tipoConsulta);
  });

  it("hides unexpected errors, keeps the access log off the body, and sets minimal headers", async () => {
    const db = openMemoryDatabase();
    loadPackage(db);
    const logs: AccessLog[] = [];
    const reported: unknown[] = [];
    const app = createApp({
      db,
      clock: {
        now() {
          throw new Error("database password leaked");
        },
        set() {
          return undefined;
        },
      },
      log: (entry) => logs.push(entry),
      reportError: (error) => reported.push(error),
    });

    const response = await app.request("/api/reloj");
    const text = await response.text();

    expect(response.status).toBe(500);
    expect(text).toBe('{"error":"Error interno"}');
    expect(text).not.toContain("password");
    expect(reported).toHaveLength(1);
    expect(logs[0]).toMatchObject({ method: "GET", path: "/api/reloj", status: 500 });
    expect(Object.keys(logs[0] ?? {})).toEqual(["method", "path", "status", "durationMs"]);
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("rejects an oversized body", async () => {
    const { app } = build();
    const response = await app.request("/api/citas/CIT-0001/transiciones", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: `{"estado":"${"x".repeat(40_000)}"}`,
    });

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Cuerpo inválido" });
  });
});
