import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

const TABBABLE =
  "button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled])";

// Survives the strict-mode remount, which would otherwise remember the dialog button.
let rememberedOpener: HTMLElement | null = null;

export function rememberDialogOpener(): void {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement) || active === document.body || active.closest(".dialog")) {
    return;
  }
  rememberedOpener = active;
}

export function Dialog(props: {
  title: string;
  children: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
  busy?: boolean;
  onConfirm?: () => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const initialFocusRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(props.onClose);
  const busyRef = useRef(Boolean(props.busy));
  const openerRef = useRef<HTMLElement | null>(null);
  onCloseRef.current = props.onClose;
  busyRef.current = Boolean(props.busy);
  const alertOnly = props.onConfirm === undefined;
  // The click that opened the dialog still owns focus while React renders it.
  if (openerRef.current === null) {
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== document.body && !active.closest(".dialog")) {
      rememberedOpener = active;
    }
    openerRef.current = rememberedOpener;
  }

  useEffect(() => {
    initialFocusRef.current?.focus();

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        if (!busyRef.current) {
          onCloseRef.current();
        }
        return;
      }
      if (event.key !== "Tab") {
        return;
      }
      const root = dialogRef.current;
      if (!root) {
        return;
      }
      const focusable = [...root.querySelectorAll<HTMLElement>(TABBABLE)];
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) {
        event.preventDefault();
        return;
      }
      const active = document.activeElement;
      const inside = active instanceof Node && root.contains(active);
      if (!inside) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
        return;
      }
      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
        return;
      }
      if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      const opener = openerRef.current;
      if (opener?.isConnected) {
        opener.focus();
      }
    };
  }, []);

  useEffect(() => {
    if (!props.busy) {
      return;
    }
    const active = document.activeElement;
    if (active instanceof HTMLElement && active.hasAttribute("disabled")) {
      initialFocusRef.current?.focus();
    }
  }, [props.busy]);

  function requestClose() {
    if (busyRef.current) {
      return;
    }
    onCloseRef.current();
  }

  return createPortal(
    <div className="dialog-backdrop" role="presentation" onClick={requestClose}>
      <div
        ref={dialogRef}
        className="dialog"
        role={alertOnly ? "alertdialog" : "dialog"}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        aria-busy={props.busy ? true : undefined}
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id={titleId}>{props.title}</h2>
        <div className="dialog-body" id={descriptionId}>
          {props.children}
        </div>
        <div className="dialog-actions">
          {props.onConfirm ? (
            <button type="button" className="secondary" ref={initialFocusRef} onClick={requestClose}>
              {props.cancelLabel ?? "Volver"}
            </button>
          ) : null}
          <button
            type="button"
            className={props.tone === "danger" ? "danger" : "primary"}
            ref={props.onConfirm ? undefined : initialFocusRef}
            disabled={Boolean(props.onConfirm) && Boolean(props.busy)}
            onClick={props.onConfirm ?? requestClose}
          >
            {props.confirmLabel ?? "Entendido"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
