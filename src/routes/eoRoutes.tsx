import { Navigate, Route } from "react-router-dom";
import { lazyWithRetry as lazy } from "../utils/lazyWithRetry";
import {
  AdminProtectedRoute,
  EoLayout,
  PermissionRoute,
} from "../components/layout";
import { PERMISSIONS } from "../constants/permissions";

const EoRecordsPage = lazy(() =>
  import("../pages/eo/EoRecordsPage").then((m) => ({
    default: m.EoRecordsPage,
  })),
);
const EoExecutiveTrackerPage = lazy(() =>
  import("../pages/eo/EoExecutiveTrackerPage").then((m) => ({
    default: m.EoExecutiveTrackerPage,
  })),
);
const EoRecordDetailPage = lazy(() =>
  import("../pages/eo/EoRecordDetailPage").then((m) => ({
    default: m.EoRecordDetailPage,
  })),
);
const EoRecordCreatePage = lazy(() =>
  import("../pages/eo/EoRecordCreatePage").then((m) => ({
    default: m.EoRecordCreatePage,
  })),
);
const EoRecordEditPage = lazy(() =>
  import("../pages/eo/EoRecordEditPage").then((m) => ({
    default: m.EoRecordEditPage,
  })),
);

export const eoRoutes = (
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
);
