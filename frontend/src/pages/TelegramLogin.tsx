import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import Icon from "../components/Icon";
import { ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { beginLogin, exchange, loadBridge, type Session, type Ticket } from "../lib/telegram";

function failure(err: unknown, mini: boolean) {
  if (!(err instanceof ApiError)) return "common.error";
  const detail = (err.data as { detail?: string } | null)?.detail;
  if (detail === "account_unavailable") return "telegram.blocked";
  if (detail === "invalid_contact") return "telegram.invalid";
  if (detail === "invalid_code") return "telegram.badCode";
  if (err.status === 429) return "telegram.limited";
  return mini ? "telegram.reopen" : "telegram.expired";
}

export default function TelegramLogin({ mini }: { mini: boolean }) {
  const { t, i18n } = useTranslation();
  const { setSession } = useAuth();
  const [challenge, setChallenge] = useState<Ticket>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [opened, setOpened] = useState(false);
  const [code, setCode] = useState("");
  const [attempt, setAttempt] = useState(0);
  const language = i18n.language;
  const timer = useRef<number>();
  const active = useRef(false);
  // StrictMode remounts effects. A signed Mini App launch is redeemable only once.
  const miniStart = useRef<Promise<Ticket | Session>>();
  const accept = useRef(setSession);
  accept.current = setSession;

  useEffect(() => {
    let ignore = false;
    active.current = true;
    const start = () => {
      if (!mini) return beginLogin(language);
      miniStart.current ??= loadBridge().then((app) => beginLogin(language, app.initData));
      return miniStart.current;
    };
    setChallenge(undefined);
    setBusy(false);
    setError("");
    setOpened(false);
    setCode("");
    void start().then(data => {
      if (ignore) return;
      if ("access" in data) {
        accept.current(data.access, data.refresh, data.user);
        return;
      }
      setChallenge(data);
      timer.current = window.setTimeout(() => {
        setError(mini ? "telegram.reopen" : "telegram.expired");
        setChallenge(undefined);
      }, data.expires_in * 1000);
    }).catch(err => {
      if (!ignore) setError(failure(err, mini));
    });
    return () => {
      active.current = false;
      ignore = true;
      window.clearTimeout(timer.current);
    };
  }, [mini, language, attempt]);

  const verify = async (ticket: string, value?: string) => {
    setBusy(true);
    setError("");
    try {
      for (let i = 0; i < 14 && active.current; i++) {
        const data = await exchange(ticket, value);
        if (!active.current) return;
        if ("access" in data) {
          setSession(data.access, data.refresh, data.user);
          return;
        }
        await new Promise(resolve => window.setTimeout(resolve, 1000));
      }
      if (active.current) setError("telegram.wait");
    } catch (err) {
      if (active.current) setError(failure(err, mini));
    } finally {
      if (active.current) setBusy(false);
    }
  };

  const share = () => {
    const app = window.Telegram?.WebApp;
    if (!challenge || !app?.isVersionAtLeast("6.9")) return setError("telegram.update");
    setBusy(true);
    setError("");
    try {
      app.requestContact(shared => {
        if (!active.current) return;
        if (shared) void verify(challenge.ticket);
        else {
          setBusy(false);
          setError("telegram.declined");
        }
      });
    } catch {
      setBusy(false);
      setError("telegram.update");
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (challenge && !busy) void verify(challenge.ticket, code);
  };

  return (
    <div className="telegram-login">
      {!challenge && !error && <p role="status">{t("common.loading")}</p>}
      {challenge && mini && (
        <>
          <p className="muted">{t("telegram.contact")}</p>
          <button type="button" className="btn" onClick={share} disabled={busy}>
            <Icon name="send" /> {t(busy ? "common.loading" : "telegram.share")}
          </button>
          {error === "telegram.wait" && (
            <button type="button" className="linklike" onClick={() => void verify(challenge.ticket)}>
              {t("common.retry")}
            </button>
          )}
        </>
      )}
      {challenge?.url && (
        <>
          <p className="muted">{t(opened ? "telegram.instructions" : "telegram.lead")}</p>
          <a className={opened ? "telegram-return" : "btn"} href={challenge.url}
            target="_blank" rel="noopener noreferrer" onClick={() => setOpened(true)}>
            <Icon name="send" /> {t(opened ? "telegram.openAgain" : "telegram.open")}
          </a>
          {opened && (
            <form onSubmit={submit}>
              <div className="field">
                <label htmlFor="tg-code">{t("telegram.code")}</label>
                <input id="tg-code" className="code-input" inputMode="numeric" maxLength={6}
                  autoComplete="one-time-code" value={code} required
                  onChange={e => setCode(e.target.value.replace(/\D/g, ""))} />
              </div>
              <button className="btn" disabled={busy || code.length !== 6}>
                {t(busy ? "common.loading" : "login.signIn")} <Icon name="forward" />
              </button>
            </form>
          )}
        </>
      )}
      {error && <p className="error" role="alert">{t(error)}</p>}
      {!mini && error && error !== "telegram.badCode" && (
        <button type="button" className="linklike" onClick={() => setAttempt(attempt + 1)}>
          {t("common.retry")}
        </button>
      )}
    </div>
  );
}
