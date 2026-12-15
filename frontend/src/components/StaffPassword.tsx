import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { ApiError, api, tokens } from "../lib/api";
import { useAuth } from "../lib/auth";
import type { Session } from "../lib/telegram";
import "./staffPassword.css";

function failure(err: unknown) {
  if (err instanceof ApiError) {
    if (err.status === 429) return "staffPassword.limit";
    const detail = (err.data as { detail?: string } | null)?.detail;
    if (detail === "wrong_password") return "staffPassword.wrong";
    if (detail === "weak_password") return "staffPassword.weak";
  }
  return "common.error";
}

export default function StaffPassword({ onDismiss }: { onDismiss: () => void }) {
  const { t } = useTranslation();
  const { user, setSession } = useAuth();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  const dismiss = () => {
    dialog.current?.close();
    onDismiss();
  };

  const change = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const current = String(data.get("current_password"));
    const next = String(data.get("new_password"));
    if (next === current || next.length < 12 || /^\p{Nd}+$/u.test(next)) {
      setError("staffPassword.weak");
      return;
    }
    const version = tokens.version;
    setError("");
    setBusy(true);
    try {
      const session = await api<Session>("/auth/staff/password/", {
        method: "POST", body: { current_password: current, new_password: next },
      });
      if (version !== tokens.version || session.user.id !== user?.id) return;
      setSession(session.access, session.refresh, session.user);
      setDone(true);
    } catch (err) {
      setError(failure(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog ref={dialog} className="staff-password" aria-labelledby={id} onCancel={(event) => {
      event.preventDefault();
      dismiss();
    }}>
      <h2 id={id}>{t("staffPassword.change")}</h2>
      {done ? (
        <>
          <p className="ok" role="status">{t("staffPassword.done")}</p>
          <div className="form-actions">
            <button type="button" className="btn" autoFocus onClick={dismiss}>{t("staffPassword.close")}</button>
          </div>
        </>
      ) : (
        <form onSubmit={change} aria-busy={busy}>
          <div className="field">
            <label htmlFor={id + "-current"}>{t("staffPassword.current")}</label>
            <input id={id + "-current"} type="password" autoComplete="current-password"
              name="current_password" maxLength={128} required readOnly={busy} />
          </div>
          <div className="field">
            <label htmlFor={id + "-new"}>{t("staffPassword.new")}</label>
            <input id={id + "-new"} type="password" autoComplete="new-password" aria-describedby={id + "-hint"}
              name="new_password" maxLength={128} required readOnly={busy} />
            <p id={id + "-hint"} className="small muted">{t("staffPassword.hint")}</p>
          </div>
          {error && <p role="alert" className="error">{t(error)}</p>}
          <div className="form-actions">
            <button className="btn" disabled={busy}>{t(busy ? "common.loading" : "common.save")}</button>
            <button type="button" className="btn quiet" onClick={dismiss}>{t(busy ? "staffPassword.close" : "common.cancel")}</button>
          </div>
        </form>
      )}
    </dialog>
  );
}
