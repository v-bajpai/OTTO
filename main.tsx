import { ErrorBoundary } from "./src/components/ErrorBoundary";
import Approvals from "./src/pages/approvals";
import ChatPage from "./src/pages/chat";
import React from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  Navigate,
  useLocation,
} from "react-router-dom";
import { AuthProvider, useAuth } from "./src/helpers/AuthProvider";
import { DEMO_SITE } from "./src/helpers/demoSite";
import { APP_PAGES } from "./src/helpers/nextPage";
import { OttoProvider } from "./src/helpers/OttoProvider";
import { OttoShell } from "./src/components/OttoShell";
import Intro from "./src/pages/intro";
import Login from "./src/pages/login";
import Overview from "./src/pages/_index";
import Simulation from "./src/pages/simulation";
import Subscriptions from "./src/pages/subscriptions";
import Grow from "./src/pages/grow";
import FutureYou from "./src/pages/future-you";
import "./theme.css";
import "./mock";
// Everything past the intro needs a login or the "Explore the demo" button.
function Inside() {
  const { user, guest, ready } = useAuth(),
    { pathname } = useLocation();
  if (!ready) return null;
  if (!user && !guest)
    return (
      <Navigate
        to={APP_PAGES.includes(pathname) ? `/login?next=${pathname}` : "/"}
        replace
      />
    );
  return (
    <OttoProvider>
      <OttoShell>
        <ErrorBoundary>
          <Routes>
            <Route
              path="*"
              element={
                <section>
                  <h1>Page not found</h1>
                  <p>This OTTO page doesn’t exist.</p>
                  <Link to="/overview">Back to Overview</Link>
                </section>
              }
            />
            <Route path="/chat" element={<ChatPage />} />
            <Route path="/overview" element={<Overview />} />
            <Route path="/simulation" element={<Simulation />} />
            <Route path="/subscriptions" element={<Subscriptions />} />
            <Route path="/grow" element={<Grow />} />
            <Route path="/future-you" element={<FutureYou />} />
            <Route path="/approvals" element={<Approvals />} />
          </Routes>
        </ErrorBoundary>
      </OttoShell>
    </OttoProvider>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Intro />} />
          <Route
            path="/login"
            element={
              DEMO_SITE ? (
                <Navigate to="/" replace />
              ) : (
                <Login key="login" mode="login" />
              )
            }
          />
          <Route
            path="/signup"
            element={
              DEMO_SITE ? (
                <Navigate to="/" replace />
              ) : (
                <Login key="signup" mode="signup" />
              )
            }
          />
          <Route path="*" element={<Inside />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
