import { Navigate, Route } from "react-router-dom";
import { lazyWithRetry as lazy } from "../utils/lazyWithRetry";
import {
  AdminProtectedRoute,
  EoLayout,
  PermissionRoute,
} from "../components/layout";
import { PERMISSIONS } from "../constants/permissions";

// Lazy pages are imported from their own files (NOT the barrel) so Rollup can
// emit a per-page chunk.
const EoExecutiveTrackerPage = lazy(() =>
  import("../pages/eo/EoExecutiveTrackerPage").then((m) => ({
    default: m.EoExecutiveTrackerPage,
  })),
);
const EoRecordCreatePage = lazy(() =>
  import("../pages/eo/EoRecordCreatePage").then((m) => ({
    default: m.EoRecordCreatePage,
  })),
);
const EoRecordDetailPage = lazy(() =>
  import("../pages/eo/EoRecordDetailPage").then((m) => ({
    default: m.EoRecordDetailPage,
  })),
);
const EoRecordEditPage = lazy(() =>
  import("../pages/eo/EoRecordEditPage").then((m) => ({
    default: m.EoRecordEditPage,
  })),
);
const EoRecordsPage = lazy(() =>
  import("../pages/eo/EoRecordsPage").then((m) => ({
    default: m.EoRecordsPage,
  })),
);

/** Executive Office routes. */
export const eoRoutes = (
  <>
    {/* Executive Office routes - dedicated layout.
        Nested ProtectedRoute -> AdminProtectedRoute -> EoLayout:
        ProtectedRoute is what bootstraps the licence store, and
        EoLayout carries the eo_platform licence guard, since no
        licence-aware route component exists. Static segments are
        ordered before :typeKey so /eo/my-assigned is not matched
        as a record type. */}
    <Route element={<AdminProtectedRoute />}>
      <Route element={<EoLayout />}>
        <Route
          element={
            <PermissionRoute requiredPermissions={[PERMISSIONS.EO_VIEW]} />
          }
        >
          <Route path="/eo" element={<Navigate to="/eo/records" replace />} />
          <Route path="/eo/my-assigned" element={<EoRecordsPage />} />
          <Route path="/eo/records" element={<EoRecordsPage />} />
          <Route
            path="/eo/executive-tracker"
            element={<EoExecutiveTrackerPage />}
          />
          <Route path="/eo/:typeKey" element={<EoRecordsPage />} />
          <Route path="/eo/:typeKey/new" element={<EoRecordCreatePage />} />
          <Route path="/eo/:typeKey/:id" element={<EoRecordDetailPage />} />
          <Route path="/eo/:typeKey/:id/edit" element={<EoRecordEditPage />} />
        </Route>
      </Route>
    </Route>
  </>
);
