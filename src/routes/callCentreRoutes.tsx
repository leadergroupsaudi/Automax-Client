import { Navigate, Route } from "react-router-dom";
import { lazyWithRetry as lazy } from "../utils/lazyWithRetry";
import {
  AdminProtectedRoute,
  CallCentreLayout,
  PermissionRoute,
} from "../components/layout";
import { PERMISSIONS } from "../constants/permissions";

// Lazy pages are imported from their own files (NOT the barrel) so Rollup can
// emit a per-page chunk.
const CallCentrePage = lazy(() =>
  import("../pages/admin/CallCentrePage").then((m) => ({
    default: m.CallCentrePage,
  })),
);
const CallHistory = lazy(() =>
  import("../pages/admin/components/CallHistory").then((m) => ({
    default: m.CallHistory,
  })),
);
const CallRecordingHistoryPage = lazy(() =>
  import("../pages/admin/CallRecordingHistoryPage").then((m) => ({
    default: m.CallRecordingHistoryPage,
  })),
);
const CommunicationsPage = lazy(() =>
  import("../pages/admin/CommunicationsPage").then((m) => ({
    default: m.CommunicationsPage,
  })),
);
const EmailPage = lazy(() =>
  import("../pages/admin/EmailPage").then((m) => ({ default: m.EmailPage })),
);
const SMSPage = lazy(() =>
  import("../pages/admin/SMSPage").then((m) => ({ default: m.SMSPage })),
);

/** Call Centre Management routes. */
export const callCentreRoutes = (
  <>
    {/* Call Centre Management - dedicated layout */}
    <Route element={<AdminProtectedRoute />}>
      <Route element={<CallCentreLayout />}>
        <Route
          path="/call-centre"
          element={<Navigate to="/call-centre/contacts" replace />}
        />
        <Route path="/call-centre/contacts" element={<CallCentrePage />} />
        <Route path="/call-centre/history" element={<CallHistory />} />
        <Route
          element={
            <PermissionRoute
              requiredPermissions={[PERMISSIONS.CALL_RECORDING_HISTORY]}
            />
          }
        >
          <Route
            path="/call-centre/recording-history"
            element={<CallRecordingHistoryPage />}
          />
        </Route>
        <Route
          element={
            <PermissionRoute
              requiredPermissions={[PERMISSIONS.COMMUNICATION_TRACK_VIEW]}
            />
          }
        >
          <Route
            path="/call-centre/communications"
            element={<CommunicationsPage />}
          />
        </Route>
        <Route path="/call-centre/email" element={<EmailPage />} />
        <Route path="/call-centre/sms" element={<SMSPage />} />
        {/* <Route path="/queries/:id" element={<QueryDetailPage />} /> */}
      </Route>
    </Route>
  </>
);
