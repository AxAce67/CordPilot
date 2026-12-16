import { Component, type ReactNode } from "react";
import { useLocation } from "react-router";
import { useI18n } from "../i18n";
import { buttonClass } from "./ui";

const RELOADED = "cordpilot.reloaded";

/** After an update the old page files are gone, so a tab opened before it has to load the page again. */
export function reloadWhenOutdated() {
  addEventListener("vite:preloadError", () => {
    try {
      // Reloading cannot help while offline or if the file is really missing, so do it at most once a minute.
      if (Date.now() - Number(sessionStorage.getItem(RELOADED)) < 60_000) return;
      sessionStorage.setItem(RELOADED, String(Date.now()));
      location.reload();
    } catch {}
  });
}

function Failed() {
  const { t } = useI18n();
  return (
    <div role="alert" className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-xl font-semibold">{t("This page could not be shown")}</h1>
      <p className="mt-3 text-sm leading-6 text-muted">
        {t("Reloading may fix it. If it keeps happening, please report it on GitHub.")}
      </p>
      <button onClick={() => location.reload()} className={`${buttonClass("primary")} mt-8`}>
        {t("Reload")}
      </button>
    </div>
  );
}

class Boundary extends Component<{ path: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  componentDidUpdate(previous: { path: string }) {
    if (this.state.failed && previous.path !== this.props.path) this.setState({ failed: false });
  }
  render() {
    return this.state.failed ? <Failed /> : this.props.children;
  }
}

export function ErrorBoundary({ children }: { children: ReactNode }) {
  return <Boundary path={useLocation().pathname}>{children}</Boundary>;
}
