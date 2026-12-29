import { Route } from "react-router-dom";
import { lazyWithRetry as lazy } from "../utils/lazyWithRetry";
import {
  AdminProtectedRoute,
  PermissionRoute,
  RequestLayout,
} from "../components/layout";
import { PERMISSIONS } from "../constants/permissions";

// Lazy pages are imported from their own files (NOT the barrel) so Rollup can
// emit a per-page chunk.
const MyRequestsPage = lazy(() =>
  import("../pages/admin/MyRequestsPage").then((m) => ({
    default: m.MyRequestsPage,
  })),
);
const RequestDetailPage = lazy(() =>
  import("../pages/admin/RequestDetailPage").then((m) => ({
    default: m.RequestDetailPage,
  })),
);
const RequestsPage = lazy(() =>
  import("../pages/admin/RequestsPage").then((m) => ({
    default: m.RequestsPage,
  })),
);

/** Request routes. */
export const requestRoutes = (
  <>
    {/* Request routes - dedicated layout */}
    <Route element={<AdminProtectedRoute />}>
      <Route element={<RequestLayout />}>
        {/* Base route requires view permission, page handles redirect if no view_all */}
        <Route
          element={
            <PermissionRoute
              requiredPermissions={[PERMISSIONS.REQUESTS_VIEW]}
            />
          }
        >
          <Route path="/requests" element={<RequestsPage />} />
          <Route path="/requests/:id" element={<RequestDetailPage />} />
        </Route>
        <Route
          element={
            <PermissionRoute
              requiredPermissions={[PERMISSIONS.REQUESTS_TRANSITION]}
            />
          }
        >
          <Route
            path="/requests/my-assigned"
            element={<MyRequestsPage type="assigned" />}
          />
        </Route>
        <Route
          element={
            <PermissionRoute
              requiredPermissions={[PERMISSIONS.REQUESTS_CREATE]}
            />
          }
        >
          <Route
            path="/requests/my-created"
            element={<MyRequestsPage type="created" />}
          />
        </Route>
      </Route>
    </Route>
  </>
);
