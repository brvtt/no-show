import { useEffect, useMemo, useRef, useState } from "react";
import {
  ApiError,
  DAYS,
  loadAgenda,
  loadCandidate,
  loadClock,
  loadPanel,
  loadReminders,
  recordOffer,
  resetDemo,
  saveClock,
  transitionAppointment,
  type Appointment,
  type AppointmentStatus,
  type Candidate,
  type CenterLabel,
  type Day,
  type OfferResponse,
  type Panel,
  type PanelOffer,
  type Reminder,
} from "./api.ts";
import { Dialog, rememberDialogOpener } from "./dialog.tsx";
import { HELP } from "./help.ts";
import { BellIcon, PersonIcon } from "./icons.tsx";
import { InfoTip } from "./info-tip.tsx";
import {
  ACTION_LABEL,
  STATUS_LABEL,
  appointmentNote,
  confirmOffer,
  confirmTransition,
  dayLabel,
  shortDay,
  dayOf,
  isPrimaryAction,
  offerLabel,
  professionalLabel,
  skipReason,
  timeOf,
} from "./labels.ts";
import { LoginScreen, type Role, type Session } from "./login-screen.tsx";
import { SettingsMenu } from "./settings-menu.tsx";
import { useTheme } from "./theme.ts";

const OFFER_PAGE_SIZE = 5;

type Pending =
  | { kind: "transition"; estado: AppointmentStatus; title: string; body: string }
  | { kind: "offer"; respuesta: OfferResponse; patientId: string; title: string; body: string }
  | { kind: "reset"; title: string; body: string };

const PAGE_SIZE = 10;

type LoadStatus = "loading" | "ready" | "error";

type AgendaView = {
  day: Day | null;
  status: LoadStatus;
  appointments: Appointment[];
};

type CandidateView = {
  id: string;
  status: LoadStatus;
  candidate: Candidate | null;
};

type ReminderView = {
  clock: string;
  status: LoadStatus;
  reminders: Reminder[];
};

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [day, setDay] = useState<Day>("2026-12-16");
  const [clock, setClock] = useState("2026-12-16 12:00");
  const [clockDraft, setClockDraft] = useState("2026-12-16 12:00");
  const [agenda, setAgenda] = useState<AgendaView>({ day: null, status: "loading", appointments: [] });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [candidateView, setCandidateView] = useState<CandidateView | null>(null);
  const [alertMessage, setAlertMessage] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [selectedOfferKey, setSelectedOfferKey] = useState<string | null>(null);
  const [theme, setTheme] = useTheme();
  const [busy, setBusy] = useState(false);
  const [center, setCenter] = useState<CenterLabel | null>(null);
  const [reminderView, setReminderView] = useState<ReminderView>({
    clock: "",
    status: "loading",
    reminders: [],
  });
  const [panel, setPanel] = useState<Panel | null>(null);
  const [panelStatus, setPanelStatus] = useState<LoadStatus>("loading");
  const actionLock = useRef(false);
  const dayRef = useRef(day);
  dayRef.current = day;
  const [tick, setTick] = useState(0);
  const [professionalId, setProfessionalId] = useState("PROF-01");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [offerPage, setOfferPage] = useState(1);
  const [focusId, setFocusId] = useState<string | null>(null);

  const agendaStatus: LoadStatus = agenda.day === day ? agenda.status : "loading";
  const appointments = agenda.day === day && agenda.status === "ready" ? agenda.appointments : [];
  const reminderStatus: LoadStatus = reminderView.clock === clock ? reminderView.status : "loading";
  const reminders = reminderView.clock === clock && reminderView.status === "ready" ? reminderView.reminders : [];
  const selected = appointments.find((appointment) => appointment.id === selectedId) ?? null;
  const candidateStatus: LoadStatus =
    selected?.liberado && candidateView?.id === selected.id ? candidateView.status : "loading";
  const candidate =
    selected?.liberado && candidateView?.id === selected.id && candidateView.status === "ready"
      ? candidateView.candidate
      : null;
  const role = session?.role ?? "secretaria";

  const professionals = useMemo(() => {
    const ids = [...new Set(appointments.map((appointment) => appointment.profesionalId))];
    ids.sort();
    return ids;
  }, [appointments]);

  const activeProfessional =
    professionalId === "all" || professionals.includes(professionalId)
      ? professionalId
      : (professionals[0] ?? "all");

  const scoped = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return appointments.filter((appointment) => {
      if (activeProfessional !== "all" && appointment.profesionalId !== activeProfessional) {
        return false;
      }
      if (!needle) {
        return true;
      }
      return [appointment.pacienteId, appointment.id, appointment.especialidad, appointment.box, appointment.profesionalId]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [appointments, activeProfessional, query]);

  const pageCount = Math.max(1, Math.ceil(scoped.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visible = scoped.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  async function refresh(nextDay: Day, keepId: string | null) {
    const agendaBody = await loadAgenda(nextDay);
    setTick((current) => current + 1);
    if (dayRef.current !== nextDay) {
      return;
    }
    setAgenda({ day: nextDay, status: "ready", appointments: agendaBody.citas });
    setCenter(agendaBody.centro);
    const kept = agendaBody.citas.find((appointment) => appointment.id === keepId) ?? null;
    setSelectedId(kept ? keepId : null);
    // The candidate depends on offers already written. Releasing a slot changes
    // `liberado` and the effect reloads it; a later answer does not, so reload here.
    if (!kept?.liberado) {
      setCandidateView(null);
      return;
    }
    try {
      const next = await loadCandidate(kept.id, clock);
      setCandidateView({ id: kept.id, status: "ready", candidate: next });
    } catch (reason) {
      setCandidateView({ id: kept.id, status: "error", candidate: null });
      throw reason;
    }
  }

  useEffect(() => {
    setPage(1);
  }, [day, professionalId, query]);

  useEffect(() => {
    if (!focusId) {
      return;
    }
    const appointment = appointments.find((item) => item.id === focusId);
    if (!appointment) {
      return;
    }
    setProfessionalId(appointment.profesionalId);
    setFocusId(null);
  }, [focusId, appointments]);

  useEffect(() => {
    let active = true;
    loadPanel()
      .then((body) => {
        if (!active) {
          return;
        }
        setPanel(body);
        setPanelStatus("ready");
      })
      .catch((reason: unknown) => {
        if (!active) {
          return;
        }
        setPanel(null);
        setPanelStatus("error");
        setAlertMessage(messageOf(reason));
      });
    return () => {
      active = false;
    };
  }, [tick]);

  useEffect(() => {
    let active = true;
    const requested = clock;
    loadReminders(requested)
      .then((body) => {
        if (!active) {
          return;
        }
        setReminderView({ clock: requested, status: "ready", reminders: body.recordatorios });
      })
      .catch((reason: unknown) => {
        if (!active) {
          return;
        }
        setReminderView({ clock: requested, status: "error", reminders: [] });
        setAlertMessage(messageOf(reason));
      });
    return () => {
      active = false;
    };
  }, [clock, tick]);

  useEffect(() => {
    let active = true;
    setAlertMessage(null);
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
          setAlertMessage(messageOf(reason));
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const requested = day;
    setAlertMessage(null);
    loadAgenda(requested)
      .then((body) => {
        if (!active) {
          return;
        }
        setAgenda({ day: requested, status: "ready", appointments: body.citas });
        setCenter(body.centro);
        setSelectedId((current) =>
          body.citas.some((appointment) => appointment.id === current) ? current : null,
        );
      })
      .catch((reason: unknown) => {
        if (!active) {
          return;
        }
        setAgenda({ day: requested, status: "error", appointments: [] });
        setAlertMessage(messageOf(reason));
      });
    return () => {
      active = false;
    };
  }, [day]);

  useEffect(() => {
    if (!selected?.liberado) {
      return;
    }
    const id = selected.id;
    let active = true;
    loadCandidate(id, clock)
      .then((body) => {
        if (!active) {
          return;
        }
        setCandidateView({ id, status: "ready", candidate: body });
      })
      .catch((reason: unknown) => {
        if (!active) {
          return;
        }
        setCandidateView({ id, status: "error", candidate: null });
        setAlertMessage(messageOf(reason));
      });
    return () => {
      active = false;
    };
  }, [selected?.id, selected?.liberado, clock]);

  async function run(action: () => Promise<void>) {
    rememberDialogOpener();
    setBusy(true);
    setAlertMessage(null);
    try {
      await action();
    } catch (reason) {
      setAlertMessage(messageOf(reason));
    } finally {
      setBusy(false);
    }
  }

  function enter(next: Session) {
    setSession(next);
    setDay("2026-12-16");
    setQuery("");
    setProfessionalId("PROF-01");
    setSelectedId(null);
    setCandidateView(null);
    setSelectedOfferKey(null);
    setPage(1);
    setOfferPage(1);
    setTick((current) => current + 1);
  }

  const selectedOffer =
    panel?.ofertas.find((offer) => `${offer.citaId}-${offer.pacienteId}` === selectedOfferKey) ?? null;

  async function applyPending() {
    const action = pending;
    if (!action || actionLock.current) {
      return;
    }
    rememberDialogOpener();
    actionLock.current = true;
    setBusy(true);
    setAlertMessage(null);
    try {
      if (action.kind === "reset") {
        const saved = await resetDemo();
        setClock(saved.en);
        setClockDraft(saved.en);
        setDay("2026-12-16");
        setSelectedId(null);
        setCandidateView(null);
        setSelectedOfferKey(null);
        setQuery("");
        setProfessionalId("PROF-01");
        setPage(1);
        setOfferPage(1);
        await refresh("2026-12-16", null);
        return;
      }
      if (!selected) {
        return;
      }
      if (action.kind === "transition") {
        try {
          await transitionAppointment(selected.id, action.estado, clock);
        } finally {
          await refresh(day, selected.id);
        }
        return;
      }
      try {
        await recordOffer({
          citaId: selected.id,
          pacienteId: action.patientId,
          respuesta: action.respuesta,
          en: clock,
        });
      } finally {
        await refresh(day, selected.id);
      }
    } catch (reason) {
      setAlertMessage(messageOf(reason));
    } finally {
      actionLock.current = false;
      setBusy(false);
      setPending(null);
    }
  }

  function askTransition(estado: AppointmentStatus) {
    if (!selected) {
      return;
    }
    const copy = confirmTransition(estado, selected.pacienteId, selected.id);
    setPending({ kind: "transition", estado, title: copy.title, body: copy.body });
  }

  function askOffer(respuesta: OfferResponse) {
    if (!selected || !candidate?.pacienteId) {
      return;
    }
    const copy = confirmOffer(respuesta, candidate.pacienteId, selected.id);
    setPending({
      kind: "offer",
      respuesta,
      patientId: candidate.pacienteId,
      title: copy.title,
      body: copy.body,
    });
  }

  function openAppointment(id: string, fechaHora: string | null) {
    if (fechaHora) {
      const date = dayOf(fechaHora);
      if (DAYS.includes(date as Day)) {
        setDay(date as Day);
      }
    }
    setSelectedOfferKey(null);
    setSelectedId(id);
    setQuery("");
    setFocusId(id);
  }

  const overlays = (
    <>
      {pending ? (
        <Dialog
          title={pending.title}
          tone={pending.kind === "reset" ? "danger" : "default"}
          confirmLabel={pending.kind === "reset" ? "Reiniciar" : "Confirmar"}
          busy={busy}
          onConfirm={() => {
            void applyPending();
          }}
          onClose={() => {
            if (!actionLock.current) {
              setPending(null);
            }
          }}
        >
          {pending.body}
        </Dialog>
      ) : null}
      {alertMessage ? (
        <Dialog title="No se pudo completar" onClose={() => setAlertMessage(null)}>
          {alertMessage}
        </Dialog>
      ) : null}
    </>
  );

  if (!session) {
    return (
      <>
        <LoginScreen theme={theme} onTheme={setTheme} onEnter={enter} />
        {overlays}
      </>
    );
  }

  function openReminder(reminder: Reminder) {
    const date = dayOf(reminder.fechaHora);
    if (DAYS.includes(date as Day)) {
      setDay(date as Day);
    }
    setSelectedOfferKey(null);
    setSelectedId(reminder.citaId);
    setQuery("");
    setFocusId(reminder.citaId);
  }

  function selectAppointment(id: string) {
    setSelectedOfferKey(null);
    setSelectedId(id);
  }

  return (
    <main className={`shell ${role}`}>
      <header className="top">
        <div>
          <p className="kicker">Agenda ambulatoria</p>
          <h1>NO-SHOW</h1>
          {center ? (
            <p className="lede">
              {center.nombre} · {center.comuna}, {center.region}
            </p>
          ) : null}
        </div>
        <div className="session">
          <PersonIcon />
          <span>
            <strong>{session.username}</strong>
            <small>{role === "secretaria" ? "Secretaria" : "Jefa del centro"}</small>
          </span>
          <SettingsMenu
            theme={theme}
            onTheme={setTheme}
            onReset={() =>
              setPending({
                kind: "reset",
                title: "Reiniciar demo",
                body: "Se borran las cancelaciones, las ofertas y las citas recuperadas de esta sesión. El reloj vuelve a 2026-12-16 12:00 y los datos quedan como en el paquete.",
              })
            }
          />
          <button type="button" className="secondary" onClick={() => setSession(null)}>
            Cerrar sesión
          </button>
        </div>
      </header>

      <div className="toolbar">
        <div className="group">
          <span>Día</span>
          <div className="choices" role="group" aria-label="Día">
            {DAYS.map((date) => (
              <button
                key={date}
                type="button"
                aria-pressed={day === date}
                onClick={() => {
                  rememberDialogOpener();
                  setDay(date);
                }}
              >
                {dayLabel(date)}
              </button>
            ))}
          </div>
        </div>
        <div className="group">
          <span className="with-tip">
            Reloj de la demo
            <InfoTip label="Qué es el reloj de la demo">{HELP.clock}</InfoTip>
          </span>
          {role === "secretaria" ? (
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
          ) : (
            <p className="clock-read">{clock}</p>
          )}
        </div>
        <label className="group search">
          Buscar
          <input
            aria-label="Buscar cita"
            placeholder="Paciente, cita o especialidad"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            spellCheck={false}
          />
        </label>
      </div>

      {role === "secretaria" ? (
        <Reminders status={reminderStatus} reminders={reminders} onOpen={openReminder} />
      ) : null}

      <div className="pros-wrap">
        <div className="with-tip">
          <span>Profesionales</span>
          <InfoTip label="Qué es un profesional">{HELP.professional}</InfoTip>
        </div>
        <div className="pros" role="group" aria-label="Profesionales">
          <button
            type="button"
            className="pro"
            aria-pressed={activeProfessional === "all"}
            onClick={() => setProfessionalId("all")}
          >
            <span>
              <strong>Todos</strong>
              <small>El día</small>
            </span>
          </button>
          {professionals.map((id) => (
            <button
              key={id}
              type="button"
              className="pro"
              aria-pressed={activeProfessional === id}
              aria-label={`${professionalLabel(id)}, ${id}`}
              onClick={() => setProfessionalId(id)}
            >
              <PersonIcon />
              <span>
                <strong>{id.replace(/^PROF-/, "")}</strong>
                <small>{id}</small>
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className={`workspace ${role}`}>
        {role === "jefa" ? (
          <PanelView
            status={panelStatus}
            panel={panel}
            page={offerPage}
            selectedKey={selectedOfferKey}
            onPage={setOfferPage}
            onSelect={(offer) => {
              setSelectedOfferKey(`${offer.citaId}-${offer.pacienteId}`);
              if (offer.fechaHora) {
                const date = dayOf(offer.fechaHora);
                if (DAYS.includes(date as Day)) {
                  setDay(date as Day);
                }
              }
              setSelectedId(offer.citaId);
              setQuery("");
              setFocusId(offer.citaId);
            }}
          />
        ) : (
          <AgendaList
            status={agendaStatus}
            visible={visible}
            total={scoped.length}
            page={currentPage}
            pageCount={pageCount}
            pageSize={PAGE_SIZE}
            showProfessional={activeProfessional === "all"}
            selectedId={selectedId}
            noteOf={(appointment) => appointmentNote(appointment, appointments)}
            onSelect={selectAppointment}
            onPage={setPage}
          />
        )}
        <div className="side">
          {role === "jefa" ? (
            <AgendaList
              status={agendaStatus}
              visible={visible}
              total={scoped.length}
              page={currentPage}
              pageCount={pageCount}
              pageSize={PAGE_SIZE}
              showProfessional={activeProfessional === "all"}
              selectedId={selectedId}
              noteOf={(appointment) => appointmentNote(appointment, appointments)}
              onSelect={selectAppointment}
              onPage={setPage}
            />
          ) : null}
          <aside className="detail" aria-live="polite">
            {selectedOffer ? (
              <OfferDetail
                offer={selectedOffer}
                onOpenOrigin={() => setSelectedOfferKey(null)}
                onOpenRecovered={
                  selectedOffer.citaRecuperadaId
                    ? () => openAppointment(selectedOffer.citaRecuperadaId as string, selectedOffer.fechaHora)
                    : null
                }
              />
            ) : selected ? (
              <Detail
                appointment={selected}
                candidate={candidate}
                candidateStatus={candidateStatus}
                recovered={appointments.find((item) => item.origenCitaId === selected.id) ?? null}
                role={role}
                busy={busy}
                onTransition={askTransition}
                onOffer={askOffer}
                onOpenRecovered={(id) => openAppointment(id, selected.fechaHora)}
              />
            ) : (
              <p className="empty">{role === "jefa" ? "Elige una cita o una oferta." : "Elige una cita para ver el cupo."}</p>
            )}
          </aside>
        </div>
      </div>
      {overlays}
    </main>
  );
}

function AgendaList(props: {
  status: LoadStatus;
  visible: readonly Appointment[];
  total: number;
  page: number;
  pageCount: number;
  pageSize: number;
  showProfessional: boolean;
  selectedId: string | null;
  noteOf: (appointment: Appointment) => string | null;
  onSelect: (id: string) => void;
  onPage: (page: number) => void;
}) {
  const summary =
    props.status === "ready"
      ? props.total === 0
        ? "Sin citas en esta vista"
        : `${props.total} ${props.total === 1 ? "cita" : "citas"}`
      : props.status === "error"
        ? "No se pudo cargar"
        : "Cargando";
  return (
    <section className="board" aria-label="Citas">
      <div className="board-head">
        <h2 className="with-tip">
          Citas
          <InfoTip label="Cómo funcionan las citas y el riesgo">
            <span>{HELP.states}</span>
            <span>{HELP.risk}</span>
          </InfoTip>
        </h2>
        <p className="fine">{summary}</p>
      </div>
      <div className="list-scroll">
        {props.status === "loading" ? <p className="empty">Cargando la agenda.</p> : null}
        {props.status === "error" ? <p className="empty">No se pudo cargar la agenda.</p> : null}
        {props.status === "ready" && props.visible.length === 0 ? <p className="empty">Ninguna cita coincide.</p> : null}
        {props.status === "ready" ? props.visible.map((appointment) => {
          const note = props.noteOf(appointment);
          return (
            <button
              key={appointment.id}
              type="button"
              className={`row ${appointment.estado}`}
              aria-pressed={appointment.id === props.selectedId}
              onClick={() => props.onSelect(appointment.id)}
            >
              <span className="time">{timeOf(appointment.fechaHora)}</span>
              <span className="box">Box {appointment.box}</span>
              <span className="who">
                <strong>{appointment.pacienteId}</strong>
                <small>
                  {appointment.id} · {appointment.especialidad}
                  {props.showProfessional ? ` · ${professionalLabel(appointment.profesionalId)}` : ""}
                </small>
                <small>{appointment.tipoConsulta}</small>
                {note ? <small className="origin">{note}</small> : null}
                {appointment.riesgo ? <small className="risk">Riesgo de inasistencia</small> : null}
              </span>
              <span className={`badge ${appointment.estado}`}>{STATUS_LABEL[appointment.estado]}</span>
            </button>
          );
        }) : null}
      </div>
      {props.status === "ready" ? (
        <Pager
          listName="citas"
          page={props.page}
          pageCount={props.pageCount}
          total={props.total}
          pageSize={props.pageSize}
          onPage={props.onPage}
        />
      ) : null}
    </section>
  );
}

function Pager(props: {
  listName: string;
  page: number;
  pageCount: number;
  total: number;
  pageSize: number;
  onPage: (page: number) => void;
}) {
  if (props.total <= props.pageSize) {
    return null;
  }
  const start = (props.page - 1) * props.pageSize + 1;
  const end = Math.min(props.total, props.page * props.pageSize);
  return (
    <div className="pager" role="group" aria-label={`Páginas de ${props.listName}`}>
      <button
        type="button"
        className="secondary"
        aria-label={`Página anterior de ${props.listName}`}
        disabled={props.page <= 1}
        onClick={() => props.onPage(props.page - 1)}
      >
        Anterior
      </button>
      <span>
        {start}–{end} de {props.total}
      </span>
      <button
        type="button"
        className="secondary"
        aria-label={`Página siguiente de ${props.listName}`}
        disabled={props.page >= props.pageCount}
        onClick={() => props.onPage(props.page + 1)}
      >
        Siguiente
      </button>
    </div>
  );
}

function Detail(props: {
  appointment: Appointment;
  candidate: Candidate | null;
  candidateStatus: LoadStatus;
  recovered: Appointment | null;
  role: Role;
  busy: boolean;
  onTransition: (estado: AppointmentStatus) => void;
  onOffer: (respuesta: OfferResponse) => void;
  onOpenRecovered: (id: string) => void;
}) {
  const { appointment, candidate, candidateStatus, recovered, role, busy } = props;
  const canOperate = role === "secretaria";
  return (
    <>
      <p className="kicker">
        <PersonIcon /> {professionalLabel(appointment.profesionalId)}
      </p>
      <h3>
        {timeOf(appointment.fechaHora)} · Box {appointment.box}
      </h3>
      <p>
        {appointment.pacienteId} · {appointment.id}
        <br />
        {appointment.especialidad} · {appointment.tipoConsulta}
        <br />
        {STATUS_LABEL[appointment.estado]}
        {appointment.riesgo ? " · Riesgo de inasistencia" : ""}
        {appointment.origenCitaId ? (
          <>
            <br />
            <span className="origin">Recuperada de {appointment.origenCitaId}</span>
          </>
        ) : null}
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
      {recovered ? (
        <RecoveredNote appointment={recovered} onOpen={() => props.onOpenRecovered(recovered.id)} />
      ) : null}
      {appointment.liberado && !recovered ? (
        <CandidateBlock
          status={candidateStatus}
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
  status: LoadStatus;
  candidate: Candidate | null;
  specialty: string;
  canOperate: boolean;
  busy: boolean;
  onOffer: (respuesta: OfferResponse) => void;
}) {
  if (props.status === "error") {
    return <p className="empty">No se pudo buscar a quién ofrecer el cupo.</p>;
  }
  const candidate = props.candidate;
  if (props.status !== "ready" || !candidate) {
    return <p className="empty">Buscando a quién ofrecer el cupo.</p>;
  }
  const { specialty, canOperate, busy } = props;
  return (
    <>
      <h4 className="with-tip">
        Siguiente persona
        <InfoTip label="Qué es una oferta">{HELP.offer}</InfoTip>
      </h4>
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
          <button className="positive" type="button" disabled={busy} onClick={() => props.onOffer("acepta")}>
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

function Reminders(props: {
  status: LoadStatus;
  reminders: readonly Reminder[];
  onOpen: (reminder: Reminder) => void;
}) {
  return (
    <section className="reminders" aria-label="Recordatorios">
      <div className="with-tip">
        <h2>
          <BellIcon /> Recordatorios
        </h2>
        <InfoTip label="Qué es un recordatorio">{HELP.reminder}</InfoTip>
      </div>
      {props.status === "loading" ? <p className="empty">Cargando los recordatorios.</p> : null}
      {props.status === "error" ? <p className="empty">No se pudieron cargar los recordatorios.</p> : null}
      {props.status === "ready" && props.reminders.length === 0 ? (
        <p className="empty">No hay recordatorios a esta hora.</p>
      ) : null}
      {props.status === "ready" && props.reminders.length > 0 ? (
        <div className="reminder-row">
          {props.reminders.map((reminder) => (
            <button key={reminder.citaId} type="button" className="reminder" onClick={() => props.onOpen(reminder)}>
              <span className="time">{timeOf(reminder.fechaHora)}</span>
              <span className="who">
                <strong>{reminder.pacienteId}</strong>
                <small>
                  {shortDay(dayOf(reminder.fechaHora))} · {reminder.especialidad}
                </small>
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function RecoveredNote(props: { appointment: Appointment; onOpen: () => void }) {
  return (
    <>
      <h4>Cupo recuperado</h4>
      <p>
        {props.appointment.pacienteId} quedó en {props.appointment.id}, confirmada, con el mismo profesional, box y hora.
        Esta oferta ya no se puede responder.
      </p>
      <button type="button" className="secondary" onClick={props.onOpen}>
        Ver cita recuperada
      </button>
    </>
  );
}

function OfferDetail(props: {
  offer: PanelOffer;
  onOpenOrigin: () => void;
  onOpenRecovered: (() => void) | null;
}) {
  const responseClass = props.offer.respuesta ?? "pendiente";
  return (
    <>
      <p className="kicker">Oferta</p>
      <h3>{props.offer.pacienteId}</h3>
      <p>
        {props.offer.citaId}
        {props.offer.fechaHora ? ` · ${timeOf(props.offer.fechaHora)}` : ""}
        <br />
        <span className={`badge ${responseClass}`}>{offerLabel(props.offer.respuesta)}</span>
        {props.offer.en ? ` · ${props.offer.en}` : ""}
      </p>
      <p className="fine">A quién se ofreció el cupo, cuándo y qué respondió. Una respuesta escrita no se cambia.</p>
      {props.offer.citaRecuperadaId ? (
        <p className="origin">La cita recuperada es {props.offer.citaRecuperadaId}.</p>
      ) : null}
      <div className="actions">
        <button type="button" className="secondary" onClick={props.onOpenOrigin}>
          Ver cita original
        </button>
        {props.onOpenRecovered ? (
          <button type="button" className="primary" onClick={props.onOpenRecovered}>
            Ver cita recuperada
          </button>
        ) : null}
      </div>
    </>
  );
}

function PanelView(props: {
  status: LoadStatus;
  panel: Panel | null;
  page: number;
  selectedKey: string | null;
  onPage: (page: number) => void;
  onSelect: (offer: PanelOffer) => void;
}) {
  const panel = props.status === "ready" ? props.panel : null;
  const offers = panel?.ofertas ?? [];
  const pageCount = Math.max(1, Math.ceil(offers.length / OFFER_PAGE_SIZE));
  const currentPage = Math.min(props.page, pageCount);
  const visible = offers.slice((currentPage - 1) * OFFER_PAGE_SIZE, currentPage * OFFER_PAGE_SIZE);

  return (
    <section className="panel" aria-label="Panel">
      <div className="board-head">
        <h2>Panel</h2>
        <p className="fine">Lo que pasó con los cupos en esta sesión.</p>
      </div>
      {panel ? (
        <>
          <div className="counts">
            <article className="metric liberated">
              <div className="with-tip">
                <span>Liberados</span>
                <InfoTip label="Qué es un cupo liberado">{HELP.liberated}</InfoTip>
              </div>
              <strong>{panel.liberados}</strong>
              <p>Cancelación con 60 minutos o más.</p>
            </article>
            <article className="metric recovered">
              <div className="with-tip">
                <span>Recuperados</span>
                <InfoTip label="Qué es un cupo recuperado" align="end">
                  {HELP.recovered}
                </InfoTip>
              </div>
              <strong>{panel.recuperados}</strong>
              <p>Oferta aceptada, misma hora y box.</p>
            </article>
          </div>
          <div className="section-head">
            <h3 className="with-tip">
              Ofertas
              <InfoTip label="Qué es una oferta">{HELP.offer}</InfoTip>
            </h3>
            <p className="fine">A quién, cuándo y qué respondió.</p>
          </div>
          {offers.length === 0 ? (
            <p className="empty">Sin ofertas registradas. Mirar a la siguiente persona no escribe una oferta.</p>
          ) : (
            <div className="offer-list">
              {visible.map((offer) => {
                const key = `${offer.citaId}-${offer.pacienteId}`;
                return (
                  <button
                    key={key}
                    type="button"
                    className={`offer-card ${offer.respuesta ?? "pendiente"}`}
                    aria-pressed={key === props.selectedKey}
                    onClick={() => props.onSelect(offer)}
                  >
                    <strong>{offer.pacienteId}</strong>
                    <span>
                      {offer.citaId} · {offerLabel(offer.respuesta)}
                    </span>
                    <small>
                      {offer.en ?? "Sin hora"}
                      {offer.citaRecuperadaId ? ` · ${offer.citaRecuperadaId}` : ""}
                    </small>
                  </button>
                );
              })}
            </div>
          )}
          <Pager
            listName="ofertas"
            page={currentPage}
            pageCount={pageCount}
            total={offers.length}
            pageSize={OFFER_PAGE_SIZE}
            onPage={props.onPage}
          />
        </>
      ) : (
        <p className="empty">{props.status === "error" ? "No se pudo cargar el panel." : "Cargando el panel."}</p>
      )}
    </section>
  );
}

function messageOf(reason: unknown): string {
  return reason instanceof ApiError ? reason.message : "No se pudo completar la acción";
}
