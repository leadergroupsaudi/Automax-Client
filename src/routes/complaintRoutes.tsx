import { Route } from "react-router-dom";
import { lazyWithRetry as lazy } from "../utils/lazyWithRetry";
import {
  AdminProtectedRoute,
  ComplaintsLayout,
  PermissionRoute,
} from "../components/layout";
import { PERMISSIONS } from "../constants/permissions";

// Lazy pages are imported from their own files (NOT the barrel) so Rollup can
// emit a per-page chunk.
const ComplaintDetailPage = lazy(() =>
  import("../pages/admin/ComplaintDetailPage").then((m) => ({
    default: m.ComplaintDetailPage,
  })),
);
const ComplaintsPage = lazy(() =>
  import("../pages/admin/ComplaintsPage").then((m) => ({
    default: m.ComplaintsPage,
  })),
);

/** Complaint routes. */
export const complaintRoutes = (
  <>
    {/* Complaint routes - dedicated layout */}
    <Route element={<AdminProtectedRoute />}>
      <Route element={<ComplaintsLayout />}>
        {/* Base route requires view permission, page handles redirect if no view_all */}
        <Route
          element={
            <PermissionRoute
              requiredPermissions={[PERMISSIONS.COMPLAINTS_VIEW]}
            />
          }
        >
          <Route path="/complaints" element={<ComplaintsPage />} />
          <Route
            path="/complaints/my-assigned"
            element={<ComplaintsPage listType="assigned" />}
          />
          <Route
            path="/complaints/my-created"
            element={<ComplaintsPage listType="created" />}
          />
          <Route path="/complaints/:id" element={<ComplaintDetailPage />} />
        </Route>
      </Route>
    </Route>
  </>
);
