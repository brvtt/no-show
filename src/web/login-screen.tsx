import { useState, type FormEvent } from "react";
import { PersonIcon } from "./icons.tsx";
import { type Theme } from "./theme.ts";

export type Role = "secretaria" | "jefa";

export type Session = {
  username: string;
  role: Role;
};

const ROLE_COPY: Record<Role, string> = {
  secretaria: "Opera la agenda, los recordatorios y las ofertas del día.",
  jefa: "Consulta los cupos liberados, los recuperados y el historial de ofertas.",
};

export function LoginScreen(props: {
  theme: Theme;
  onTheme: (theme: Theme) => void;
  onEnter: (session: Session) => void;
}) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("secretaria");
  const ready = username.trim() !== "" && password !== "";

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!ready) {
      return;
    }
    props.onEnter({ username: username.trim(), role });
  }

  return (
    <main className="login">
      <form className="login-card" onSubmit={submit}>
        <div className="segment" role="group" aria-label="Apariencia">
          <button type="button" aria-pressed={props.theme === "light"} onClick={() => props.onTheme("light")}>
            Claro
          </button>
          <button type="button" aria-pressed={props.theme === "dark"} onClick={() => props.onTheme("dark")}>
            Oscuro
          </button>
        </div>
        <p className="kicker">Agenda ambulatoria</p>
        <h1>NO-SHOW</h1>
        <p className="lede">Cupos que no se pierden. Datos ficticios.</p>

        <label className="field">
          Usuario
          <input
            name="username"
            autoComplete="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
          />
        </label>
        <label className="field">
          Contraseña
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>

        <fieldset className="role-field">
          <legend>Perfil</legend>
          <div className="segment" role="group" aria-label="Perfil">
            <button type="button" aria-pressed={role === "secretaria"} onClick={() => setRole("secretaria")}>
              <PersonIcon />
              Secretaria
            </button>
            <button type="button" aria-pressed={role === "jefa"} onClick={() => setRole("jefa")}>
              <PersonIcon />
              Jefa
            </button>
          </div>
          <p className="lede">{ROLE_COPY[role]}</p>
        </fieldset>

        <button className="primary enter" type="submit" disabled={!ready}>
          Entrar
        </button>
        <p className="fine">Cualquier usuario y contraseña sirven. El perfil solo elige la pantalla.</p>
      </form>
    </main>
  );
}
