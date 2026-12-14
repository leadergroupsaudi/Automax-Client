import { Route } from "react-router-dom";
import { lazyWithRetry as lazy } from "../utils/lazyWithRetry";
import {
  AdminProtectedRoute,
  PermissionRoute,
  QueryLayout,
} from "../components/layout";
import { PERMISSIONS } from "../constants/permissions";

// Lazy pages are imported from their own files (NOT the barrel) so Rollup can
// emit a per-page chunk.
const QueriesPage = lazy(() =>
  import("../pages/admin/QueriesPage").then((m) => ({
    default: m.QueriesPage,
  })),
);
const QueryDetailPage = lazy(() =>
  import("../pages/admin/QueryDetailPage").then((m) => ({
    default: m.QueryDetailPage,
  })),
);

/** Query routes. */
export const queryRoutes = (
  <>
    {/* Query routes - dedicated layout */}
    <Route element={<AdminProtectedRoute />}>
      <Route element={<QueryLayout />}>
        {/* Base route requires view permission, page handles redirect if no view_all */}
        <Route
          element={
            <PermissionRoute requiredPermissions={[PERMISSIONS.QUERIES_VIEW]} />
          }
        >
          <Route path="/queries" element={<QueriesPage />} />
          <Route
            path="/queries/my-assigned"
            element={<QueriesPage listType="assigned" />}
          />
          <Route
            path="/queries/my-created"
            element={<QueriesPage listType="created" />}
          />
          <Route path="/queries/:id" element={<QueryDetailPage />} />
        </Route>
      </Route>
    </Route>
  </>
);
