import { DashboardSession } from "./pages/dashboard/Shell";
import {Verify} from "./pages/Verify"
import { Docs, Legal } from "./pages/Resources";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router";
import { I18nProvider } from "./i18n";
import { Consent } from "./pages/Consent";
import { GuildPage } from "./pages/GuildPage";
import { Dashboard } from "./pages/Dashboard";
import { Home } from "./pages/Home";
import { Login } from "./pages/Login";
import { NotFound } from "./pages/NotFound";
import "./styles.css";
import { slideSwitchers } from "./components/switcher";
import { ConfirmHost } from "./components/confirm";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <I18nProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/verify/:guild/:id" element={<Verify/>}/>
          <Route path="/login" element={<Login />} />
          <Route path="/consent" element={<Consent />} />
          <Route element={<DashboardSession />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/dashboard/:guildId/:section?" element={<GuildPage />} />
          </Route>
          <Route path="/docs" element={<Docs />} />
          <Route path="/terms" element={<Legal policy="terms" />} />
          <Route path="/privacy" element={<Legal policy="privacy" />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
      <ConfirmHost />
    </I18nProvider>
  </StrictMode>,
);
slideSwitchers();
