import { Navigate, Route } from "react-router-dom";
import { lazyWithRetry as lazy } from "../utils/lazyWithRetry";
import {
  AdminProtectedRoute,
  PermissionRoute,
  ReportsLayout,
} from "../components/layout";
import { PERMISSIONS } from "../constants/permissions";

// Lazy pages are imported from their own files (NOT the barrel) so Rollup can
// emit a per-page chunk.
const ReportBuilderPage = lazy(
  () => import("../pages/admin/ReportBuilderPage"),
);
const ReportTemplateBuilderPage = lazy(
  () => import("../pages/admin/ReportTemplateBuilderPage"),
);
const ReportTemplatesListPage = lazy(
  () => import("../pages/admin/ReportTemplatesListPage"),
);
const ReportTemplatesPage = lazy(
  () => import("../pages/admin/ReportTemplatesPage"),
);

/** Reports routes. */
export const reportRoutes = (
  <>
    {/* Reports routes - dedicated layout */}
    <Route element={<AdminProtectedRoute />}>
      <Route
        element={
          <PermissionRoute requiredPermissions={[PERMISSIONS.REPORTS_VIEW]} />
        }
      >
        {/* Old URL from the removed ReportLayout menu. */}
        <Route
          path="/report-templates"
          element={<Navigate to="/reports/templates" replace />}
        />
        <Route element={<ReportsLayout />}>
          <Route path="/reports" element={<ReportTemplatesPage />} />
          <Route path="/reports/builder" element={<ReportBuilderPage />} />
          <Route
            path="/reports/builder/:templateId"
            element={<ReportBuilderPage />}
          />
          <Route
            path="/reports/templates"
            element={<ReportTemplatesListPage />}
          />
          <Route
            path="/reports/templates/:id/edit"
            element={<ReportTemplateBuilderPage />}
          />
        </Route>
      </Route>
    </Route>
  </>
);
