import { Navigate, Route } from "react-router-dom";
import { lazyWithRetry as lazy } from "../utils/lazyWithRetry";
import { AuthLayout } from "../components/layout";
import { LoginPage } from "../pages/LoginPage";
import { RegisterPage } from "../pages/RegisterPage";
import SSOCompletePage from "../pages/SSOCompletePage";
import { ForgotPasswordPage } from "../pages/ForgetPasswordPage";

// Lazy pages are imported from their own files (NOT the barrel) so Rollup can
// emit a per-page chunk.
const IncidentFeedbackPage = lazy(() =>
  import("../pages/IncidentFeedbackPage").then((m) => ({
    default: m.CitizenIncidentFeedbackPage,
  })),
);

/** Authentication routes. */
export function authRoutes(enableSignup: boolean) {
  return (
    <>
      {/* Auth routes */}
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/register"
          element={
            enableSignup ? <RegisterPage /> : <Navigate to="/login" replace />
          }
        />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      </Route>

      {/* SSO complete — public, bootstraps its own auth from URL params */}
      <Route path="/sso-complete" element={<SSOCompletePage />} />
      <Route path="/feedback/:incidentId" element={<IncidentFeedbackPage />} />
    </>
  );
}
