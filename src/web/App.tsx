import { useEffect, useState } from "react";
import {
  DAYS,
  loadAgenda,
  loadCandidate,
  loadClock,
  loadPanel,
  loadReminders,
  recordOffer,
  saveClock,
  transitionAppointment,
  type Appointment,
  type AppointmentStatus,
  type Candidate,
  type CenterLabel,
  type Day,
  type OfferResponse,
  type Panel,
  type Reminder,
} from "./api.ts";
import {
  ACTION_LABEL,
  STATUS_LABEL,
  dayLabel,
  dayOf,
  isPrimaryAction,
  offerLabel,
  skipReason,
  timeOf,
} from "./labels.ts";

type Role = "secretaria" | "jefa";

export function App() {
  const [role, setRole] = useState<Role>("secretaria");
  const [day, setDay] = useState<Day>("2026-12-16");
  const [clock, setClock] = useState("2026-12-16 12:00");
  const [clockDraft, setClockDraft] = useState("2026-12-16 12:00");
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [candidate, setCandidate] = useState<Candidate | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [center, setCenter] = useState<CenterLabel | null>(null);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [tick, setTick] = useState(0);

  const selected = appointments.find((appointment) => appointment.id === selectedId) ?? null;

  async function refresh(nextDay: Day, keepId: string | null) {
    const agenda = await loadAgenda(nextDay);
    setAppointments(agenda.citas);
    const kept = agenda.citas.find((appointment) => appointment.id === keepId) ?? null;
    setSelectedId(kept ? keepId : null);
    // The candidate depends on offers already written. Releasing a slot changes
    // `liberado` and the effect reloads it; a later answer does not, so reload here.
    if (!kept?.liberado) {
      setCandidate(null);
      return;
    }
    setCandidate(await loadCandidate(kept.id, clock));
    setTick((current) => current + 1);
  }

  useEffect(() => {
    let active = true;
    Promise.all([loadPanel(), loadReminders(clock)])
      .then(([panelBody, reminderBody]) => {
        if (!active) {
          return;
        }
        setPanel(panelBody);
        setReminders(reminderBody.recordatorios);
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(messageOf(reason));
        }
      });
    return () => {
      active = false;
    };
  }, [clock, tick]);

  useEffect(() => {
    let active = true;
    setError(null);
    loadClock()
      .then((body) => {
        if (!active) {
          return;
        }
        setClock(body.en);
        setClockDraft(body.en);
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(messageOf(reason));
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setError(null);
    setLoading(true);
    loadAgenda(day)
      .then((body) => {
        if (!active) {
          return;
        }
        setAppointments(body.citas);
        setCenter(body.centro);
        setSelectedId((current) =>
          body.citas.some((appointment) => appointment.id === current) ? current : null,
        );
        setLoading(false);
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(messageOf(reason));
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [day]);

  useEffect(() => {
    if (!selected?.liberado) {
      setCandidate(null);
      return;
    }
    let active = true;
    loadCandidate(selected.id, clock)
      .then((body) => {
        if (active) {
          setCandidate(body);
        }
      })
      .catch((reason: unknown) => {
        if (active) {
          setCandidate(null);
          setError(messageOf(reason));
        }
      });
    return () => {
      active = false;
    };
  }, [selected?.id, selected?.liberado, clock]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setBusy(false);
    }
  }

  const groups = groupByProfessional(appointments);

  return (
    <main className="app">
      <header>
        <h1>Cupos que no se pierden</h1>
        <p className="lede">Datos ficticios. La regla la decide el servidor.</p>
        {center ? (
          <p className="lede">
            {center.nombre} · {center.comuna}, {center.region}
          </p>
        ) : null}
        <div className="bar">
          <div className="group">
            <span>Rol</span>
            <div className="choices" role="group" aria-label="Rol">
              <button type="button" aria-pressed={role === "secretaria"} onClick={() => setRole("secretaria")}>
                Secretaria
              </button>
              <button type="button" aria-pressed={role === "jefa"} onClick={() => setRole("jefa")}>
                Jefa
              </button>
            </div>
          </div>
          <div className="group">
            <span>Día</span>
            <div className="choices" role="group" aria-label="Día">
              {DAYS.map((date) => (
                <button
                  key={date}
                  type="button"
                  aria-pressed={day === date}
                  onClick={() => setDay(date)}
                >
                  {dayLabel(date)}
                </button>
              ))}
            </div>
          </div>
          <div className="group">
            <span>Reloj de la demo</span>
            <form
              className="clock-form"
              onSubmit={(event) => {
                event.preventDefault();
                void run(async () => {
                  const saved = await saveClock(clockDraft);
                  setClock(saved.en);
                  setClockDraft(saved.en);
                });
              }}
            >
              <input
                aria-label="Reloj de la demo"
                value={clockDraft}
                onChange={(event) => setClockDraft(event.target.value)}
                spellCheck={false}
              />
              <button className="secondary" type="submit" disabled={busy}>
                Fijar
              </button>
            </form>
          </div>
        </div>
      </header>

      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}

      <Reminders
        reminders={reminders}
        onOpen={(reminder) => {
          const date = dayOf(reminder.fechaHora);
          if (DAYS.includes(date as Day)) {
            setDay(date as Day);
          }
          setSelectedId(reminder.citaId);
        }}
      />

      <div className="workspace">
        <div>
          {loading ? <p className="empty">Cargando la agenda.</p> : null}
          {groups.map(([professionalId, rows]) => (
            <section key={professionalId} aria-label={professionalId}>
              <h2>{professionalId}</h2>
              {rows.map((appointment) => (
                <button
                  key={appointment.id}
                  type="button"
                  className="row"
                  aria-pressed={appointment.id === selectedId}
                  onClick={() => setSelectedId(appointment.id)}
                >
                  <span className="time">{timeOf(appointment.fechaHora)}</span>
                  <span>{appointment.box}</span>
                  <span className="who">
                    <strong>{appointment.pacienteId}</strong>
                    <small>
                      {appointment.id} · {appointment.especialidad}
                    </small>
                    <small>{appointment.tipoConsulta}</small>
                    {appointment.riesgo ? <small className="risk">Riesgo de inasistencia</small> : null}
                  </span>
                  <span className={`badge ${appointment.estado}`}>{STATUS_LABEL[appointment.estado]}</span>
                </button>
              ))}
            </section>
          ))}
        </div>

        <div className="side">
          {role === "jefa" ? <PanelView panel={panel} /> : null}
          <aside className="detail" aria-live="polite">
          {selected ? (
            <Detail
              appointment={selected}
              candidate={candidate}
              role={role}
              busy={busy}
              onTransition={(estado) =>
                run(async () => {
                  await transitionAppointment(selected.id, estado, clock);
                  await refresh(day, selected.id);
                })
              }
              onOffer={(respuesta) =>
                run(async () => {
                  if (!candidate?.pacienteId) {
                    return;
                  }
                  await recordOffer({
                    citaId: selected.id,
                    pacienteId: candidate.pacienteId,
                    respuesta,
                    en: clock,
                  });
                  await refresh(day, selected.id);
                })
              }
            />
          ) : (
            <p className="empty">Elige una cita para ver el cupo.</p>
          )}
          </aside>
        </div>
      </div>
    </main>
  );
}

function Detail(props: {
  appointment: Appointment;
  candidate: Candidate | null;
  role: Role;
  busy: boolean;
  onTransition: (estado: AppointmentStatus) => void;
  onOffer: (respuesta: OfferResponse) => void;
}) {
  const { appointment, candidate, role, busy } = props;
  const canOperate = role === "secretaria";
  return (
    <>
      <h3>
        {timeOf(appointment.fechaHora)} · {appointment.box}
      </h3>
      <p>
        {appointment.pacienteId} · {appointment.id}
        <br />
        {appointment.especialidad} · {appointment.tipoConsulta}
        <br />
        {STATUS_LABEL[appointment.estado]}
        {appointment.riesgo ? " · Riesgo de inasistencia" : ""}
      </p>
      {canOperate && appointment.acciones.length > 0 ? (
        <div className="actions">
          {appointment.acciones.map((estado) => (
            <button
              key={estado}
              type="button"
              className={isPrimaryAction(estado) ? "primary" : "secondary"}
              disabled={busy}
              onClick={() => props.onTransition(estado)}
            >
              {ACTION_LABEL[estado]}
            </button>
          ))}
        </div>
      ) : null}
      {role === "jefa" ? <p className="empty">Modo jefa: la agenda se consulta, no se modifica.</p> : null}
      {appointment.liberado ? (
        <CandidateBlock
          candidate={candidate}
          specialty={appointment.especialidad}
          canOperate={canOperate}
          busy={busy}
          onOffer={props.onOffer}
        />
      ) : null}
    </>
  );
}

function CandidateBlock(props: {
  candidate: Candidate | null;
  specialty: string;
  canOperate: boolean;
  busy: boolean;
  onOffer: (respuesta: OfferResponse) => void;
}) {
  const { candidate, specialty, canOperate, busy } = props;
  if (!candidate) {
    return <p className="empty">Buscando a quién ofrecer el cupo.</p>;
  }
  return (
    <>
      <h4>Siguiente persona</h4>
      {candidate.pacienteId ? (
        <p>
          {candidate.pacienteId} · {candidate.prioridad}
          <br />
          {specialty}
          <br />
          Ingreso {candidate.fechaIngreso}
        </p>
      ) : (
        <p>No hay una persona elegible. El cupo sigue liberado.</p>
      )}
      {candidate.saltos.length > 0 ? (
        <>
          <h4>Se saltó</h4>
          <ul>
            {candidate.saltos.map((skip) => (
              <li key={`${skip.pacienteId}-${skip.motivo}`}>
                {skip.pacienteId}: {skipReason(skip.motivo)}
                {skip.centro ? ` · ${skip.centro.comuna}, ${skip.centro.region}` : ""}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {canOperate && candidate.pacienteId ? (
        <div className="actions">
          <button className="primary" type="button" disabled={busy} onClick={() => props.onOffer("acepta")}>
            Acepta
          </button>
          <button className="secondary" type="button" disabled={busy} onClick={() => props.onOffer("rechaza")}>
            Rechaza
          </button>
          <button className="secondary" type="button" disabled={busy} onClick={() => props.onOffer("no_contesta")}>
            No contesta
          </button>
        </div>
      ) : null}
    </>
  );
}

function Reminders(props: { reminders: readonly Reminder[]; onOpen: (reminder: Reminder) => void }) {
  return (
    <section className="reminders" aria-label="Recordatorios">
      <h2>Recordatorios</h2>
      {props.reminders.length === 0 ? (
        <p className="empty">No hay recordatorios a esta hora.</p>
      ) : (
        <div className="scroll">
          {props.reminders.map((reminder) => (
            <button
              key={reminder.citaId}
              type="button"
              className="reminder"
              onClick={() => props.onOpen(reminder)}
            >
              <span className="time">{timeOf(reminder.fechaHora)}</span>
              <span className="who">
                <strong>{reminder.pacienteId}</strong>
                <small>
                  {dayOf(reminder.fechaHora)} · {reminder.citaId} · {reminder.especialidad}
                </small>
              </span>
              <span className={`badge ${reminder.estado}`}>{STATUS_LABEL[reminder.estado]}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

function PanelView(props: { panel: Panel | null }) {
  const panel = props.panel;
  return (
    <section className="detail" aria-label="Panel">
      <h3>Panel</h3>
      {panel ? (
        <>
          <div className="counts">
            <p>
              <strong>{panel.liberados}</strong>
              <span>Liberados</span>
            </p>
            <p>
              <strong>{panel.recuperados}</strong>
              <span>Recuperados</span>
            </p>
          </div>
          <h4>Historial de ofertas</h4>
          {panel.ofertas.length === 0 ? (
            <p className="empty">Sin ofertas registradas.</p>
          ) : (
            <ul className="scroll">
              {panel.ofertas.map((offer) => (
                <li key={`${offer.citaId}-${offer.pacienteId}`}>
                  {offer.citaId} · {offer.pacienteId} · {offerLabel(offer.respuesta)}
                  {offer.en ? ` · ${offer.en}` : ""}
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <p className="empty">Cargando el panel.</p>
      )}
    </section>
  );
}

function groupByProfessional(appointments: readonly Appointment[]): [string, Appointment[]][] {
  const groups = new Map<string, Appointment[]>();
  for (const appointment of appointments) {
    const rows = groups.get(appointment.profesionalId);
    if (rows) {
      rows.push(appointment);
    } else {
      groups.set(appointment.profesionalId, [appointment]);
    }
  }
  return [...groups.entries()].sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0));
}

function messageOf(reason: unknown): string {
  return reason instanceof Error ? reason.message : "No se pudo completar la acción";
}
