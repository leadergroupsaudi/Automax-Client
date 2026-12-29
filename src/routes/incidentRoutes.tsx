import { Route } from "react-router-dom";
import { lazyWithRetry as lazy } from "../utils/lazyWithRetry";
import {
  AdminProtectedRoute,
  IncidentLayout,
  PermissionRoute,
} from "../components/layout";
import { PERMISSIONS } from "../constants/permissions";
import { isEPM940Client } from "./clientFlags";
import { IncidentDetailsRoute } from "./IncidentDetailsRoute";
import { IncidentDraftRoute } from "./IncidentDraftRoute";
import { isNazahaClient } from "../utils/nazaha";

// Lazy pages are imported from their own files (NOT the barrel) so Rollup can
// emit a per-page chunk.
const NazahaIncidentCreatePage = lazy(() =>
  import("../pages/admin/NazahaIncidentForm").then((m) => ({
    default: m.NazahaIncidentCreatePage,
  })),
);
const MyDraftsPage = lazy(() =>
  import("../pages/incidents/MyDraftsPage").then((m) => ({
    default: m.MyDraftsPage,
  })),
);
const IncidentCreatePage = lazy(() =>
  import("../pages/admin/IncidentCreatePage").then((m) => ({
    default: m.IncidentCreatePage,
  })),
);
const IncidentEditPage = lazy(() =>
  import("../pages/admin/IncidentEditPage").then((m) => ({
    default: m.IncidentEditPage,
  })),
);
const IncidentsListPage = lazy(() =>
  import("../pages/incidents/ListPage").then((m) => ({
    default: m.IncidentsListPage,
  })),
);
const IncidentsPage = lazy(() =>
  import("../pages/admin/IncidentsPage").then((m) => ({
    default: m.IncidentsPage,
  })),
);
const MyIncidentsPage = lazy(() =>
  import("../pages/admin/MyIncidentsPage").then((m) => ({
    default: m.MyIncidentsPage,
  })),
);
const QualityAuditPage = lazy(() => import("../pages/admin/QualityAuditPage"));

/** Incident routes. */
export const incidentRoutes = (
  <>
    {/* Incident routes - separate layout */}
    <Route element={<AdminProtectedRoute />}>
      <Route element={<IncidentLayout />}>
        <Route
          element={
            <PermissionRoute
              requiredPermissions={[PERMISSIONS.QUALITY_AUDIT_VIEW]}
            />
          }
        >
          <Route
            path="/incidents/quality-audit"
            element={<QualityAuditPage />}
          />
        </Route>
        {/* Base route requires view permission, page handles redirect if no view_all */}
        <Route
          element={
            <PermissionRoute
              requiredPermissions={[PERMISSIONS.INCIDENTS_VIEW]}
            />
          }
        >
          <Route
            path="/incidents"
            element={isEPM940Client ? <IncidentsListPage /> : <IncidentsPage />}
          />
          <Route path="/incidents/:id" element={<IncidentDetailsRoute />} />
          <Route path="/incidents/:id/edit" element={<IncidentEditPage />} />
        </Route>
        <Route
          element={
            <PermissionRoute
              requiredPermissions={[PERMISSIONS.INCIDENTS_TRANSITION]}
            />
          }
        >
          <Route
            path="/incidents/my-assigned"
            element={
              isEPM940Client ? (
                <IncidentsListPage type="assigned" />
              ) : (
                <MyIncidentsPage type="assigned" />
              )
            }
          />
        </Route>
        <Route
          element={
            <PermissionRoute
              requiredPermissions={[PERMISSIONS.INCIDENTS_CREATE]}
            />
          }
        >
          <Route
            path="/incidents/my-created"
            element={
              isEPM940Client ? (
                <IncidentsListPage type="created" />
              ) : (
                <MyIncidentsPage type="created" />
              )
            }
          />
          <Route
            path="/incidents/new"
            element={
              isNazahaClient ? (
                <NazahaIncidentCreatePage />
              ) : (
                <IncidentCreatePage />
              )
            }
          />
          <Route path="/incidents/:id/clone" element={<IncidentCreatePage />} />
          <Route path="/incidents/drafts" element={<MyDraftsPage />} />
          <Route
            path="/incidents/drafts/:draftId"
            element={<IncidentDraftRoute />}
          />
        </Route>
      </Route>
    </Route>
  </>
);
