import { lazy, StrictMode, Suspense, useEffect, type ComponentType } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes, useLocation } from "react-router";
import { I18nProvider, initialLang, loadLang } from "./i18n";
import { ErrorBoundary, reloadWhenOutdated } from "./components/ErrorBoundary";
import { NotFound } from "./pages/NotFound";

const page = <K extends string>(load: () => Promise<Record<K, ComponentType<any>>>, name: K) =>
  lazy(() => load().then((m) => ({ default: m[name] })));
const Home = page(() => import("./pages/Home"), "Home");
const Login = page(() => import("./pages/Login"), "Login");
const Consent = page(() => import("./pages/Consent"), "Consent");
const Verify = page(() => import("./pages/Verify"), "Verify");
const Docs = page(() => import("./pages/Docs"), "Docs");
const Legal = page(() => import("./pages/Legal"), "Legal");
const Status = page(() => import("./pages/Status"), "Status");
const DashboardSession = page(() => import("./pages/dashboard/Shell"), "DashboardSession");
const Dashboard = page(() => import("./pages/Dashboard"), "Dashboard");
const GuildPage = page(() => import("./pages/GuildPage"), "GuildPage");
const Account = page(() => import("./pages/Account"), "Account");
import "./styles.css";
import { slideSwitchers } from "./components/switcher";
import { ConfirmHost } from "./components/confirm";

function ScrollOnNavigate() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) {
      scrollTo({ top: 0, behavior: "instant" });
      return;
    }
    const id = decodeURIComponent(hash.slice(1));
    const until = performance.now() + 3000;
    let frame = 0;
    // Lazy pages render after navigation, so wait for the target to appear.
    const find = () => {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView();
      else if (performance.now() < until) frame = requestAnimationFrame(find);
    };
    find();
    return () => cancelAnimationFrame(frame);
  }, [pathname, hash]);
  return null;
}

reloadWhenOutdated();
const lang = initialLang();
// A catalog that fails to load must not keep the page from opening; its keys are readable English.
await loadLang(lang).catch(() => {});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <I18nProvider initial={lang}>
      <BrowserRouter>
        <ScrollOnNavigate />
        <ErrorBoundary>
          <Suspense>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/verify/:guild/:id" element={<Verify />} />
              <Route path="/login" element={<Login />} />
              <Route path="/consent" element={<Consent />} />
              <Route element={<DashboardSession />}>
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/dashboard/account" element={<Account />} />
                <Route path="/dashboard/:guildId/:section?" element={<GuildPage />} />
              </Route>
              <Route path="/docs/:slug?" element={<Docs />} />
              <Route path="/status" element={<Status />} />
              <Route path="/terms" element={<Legal policy="terms" />} />
              <Route path="/privacy" element={<Legal policy="privacy" />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </BrowserRouter>
      <ConfirmHost />
    </I18nProvider>
  </StrictMode>,
);
slideSwitchers();
