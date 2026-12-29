import { Route } from "react-router-dom";
import { lazyWithRetry as lazy } from "../utils/lazyWithRetry";
import {
  AdminProtectedRoute,
  PermissionRoute,
  WorkflowLayout,
} from "../components/layout";
import { PERMISSIONS } from "../constants/permissions";

// Lazy pages are imported from their own files (NOT the barrel) so Rollup can
// emit a per-page chunk.
const WorkflowDesignerPage = lazy(() =>
  import("../pages/admin/WorkflowDesignerPage").then((m) => ({
    default: m.WorkflowDesignerPage,
  })),
);
const WorkflowsPage = lazy(() =>
  import("../pages/admin/WorkflowsPage").then((m) => ({
    default: m.WorkflowsPage,
  })),
);

/** Workflow routes. */
export const workflowRoutes = (
  <>
    {/* Workflow routes - separate layout */}
    <Route element={<AdminProtectedRoute />}>
      <Route
        element={
          <PermissionRoute requiredPermissions={[PERMISSIONS.WORKFLOWS_VIEW]} />
        }
      >
        <Route element={<WorkflowLayout />}>
          <Route path="/workflows" element={<WorkflowsPage />} />
          <Route path="/workflows/:id" element={<WorkflowDesignerPage />} />
        </Route>
      </Route>
    </Route>
  </>
);
