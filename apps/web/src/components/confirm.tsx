import { useEffect, useRef, useState, type ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import { useI18n } from "../i18n";
import { Button } from "./ui";

type Ask = { title: string; body?: ReactNode; action: string; danger?: boolean };
type Request = Ask & { done: (ok: boolean) => void };

let open: ((r: Request) => void) | undefined;

export const ask = (a: Ask) => new Promise<boolean>((done) => (open ? open({ ...a, done }) : done(false)));

export function ConfirmHost() {
  const { lang } = useI18n();
  const [current, set] = useState<Request>();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    open = (r) => set((old) => (old ? (r.done(false), old) : r));
    return () => void (open = undefined);
  }, []);
  useEffect(() => {
    if (!current || ref.current?.open) return;
    ref.current?.showModal();
    ref.current
      ?.querySelector<HTMLButtonElement>(
        current.danger ? ".confirm-actions button" : ".confirm-actions button:last-child",
      )
      ?.focus();
  }, [current]);
  const close = (ok: boolean) => {
    current?.done(ok);
    set(undefined);
    ref.current?.close();
  };
  return (
    <dialog
      ref={ref}
      className="confirm"
      aria-labelledby="confirm-title"
      onCancel={(e) => {
        e.preventDefault();
        close(false);
      }}
      onMouseDown={(e) => e.target === e.currentTarget && close(false)}
    >
      {current && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            close(true);
          }}
        >
          <div className="confirm-body">
            {current.danger && (
              <span className="confirm-icon">
                <AlertTriangle size={18} />
              </span>
            )}
            <div>
              <h2 id="confirm-title">{current.title}</h2>
              {current.body && <p>{current.body}</p>}
            </div>
          </div>
          <div className="confirm-actions">
            <Button type="button" variant="secondary" onClick={() => close(false)}>
              {lang === "ja" ? "キャンセル" : "Cancel"}
            </Button>
            <Button variant={current.danger ? "danger" : "primary"}>{current.action}</Button>
          </div>
        </form>
      )}
    </dialog>
  );
}
