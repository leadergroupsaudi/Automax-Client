import { Route } from "react-router-dom";
import { lazyWithRetry as lazy } from "../utils/lazyWithRetry";
import {
  AdminProtectedRoute,
  DispatcherLayout,
  PermissionRoute,
} from "../components/layout";
import { PERMISSIONS } from "../constants/permissions";

// Lazy pages are imported from their own files (NOT the barrel) so Rollup can
// emit a per-page chunk.
const DispatcherListPage = lazy(() =>
  import("../pages/dispatcher/ListPage").then((m) => ({
    default: m.DispatcherListPage,
  })),
);
const FireStationFormPage = lazy(() =>
  import("../pages/dispatcher/FireStationFormPage").then((m) => ({
    default: m.FireStationFormPage,
  })),
);
const ShiftsPage = lazy(() =>
  import("../pages/dispatcher/ShiftsPage").then((m) => ({
    default: m.ShiftsPage,
  })),
);
const ShiftFormPage = lazy(() =>
  import("../pages/dispatcher/ShiftFormPage").then((m) => ({
    default: m.ShiftFormPage,
  })),
);
const UnitFormPage = lazy(() =>
  import("../pages/dispatcher/UnitFormPage").then((m) => ({
    default: m.UnitFormPage,
  })),
);
const UnitManagementPage = lazy(() =>
  import("../pages/dispatcher/UnitManagementPage").then((m) => ({
    default: m.UnitManagementPage,
  })),
);
const UnitTypeFormPage = lazy(() =>
  import("../pages/dispatcher/UnitTypeFormPage").then((m) => ({
    default: m.UnitTypeFormPage,
  })),
);

/** Dispatcher routes. */
export const dispatcherRoutes = (
  <>
    {/* Dispatcher routes - separate layout */}
    <Route element={<AdminProtectedRoute />}>
      <Route element={<DispatcherLayout />}>
        <Route
          element={
            <PermissionRoute
              requiredPermissions={[PERMISSIONS.DISPATCHER_VIEW]}
            />
          }
        >
          <Route path="/dispatcher/:id?" element={<DispatcherListPage />} />
          <Route
            element={
              <PermissionRoute requiredPermissions={[PERMISSIONS.UNITS_VIEW]} />
            }
          >
            <Route
              path="/unit-management/units"
              element={<UnitManagementPage kind="units" />}
            />
          </Route>
          <Route
            element={
              <PermissionRoute
                requiredPermissions={[PERMISSIONS.UNITS_CREATE]}
              />
            }
          >
            <Route
              path="/unit-management/units/new"
              element={<UnitFormPage />}
            />
          </Route>
          <Route
            element={
              <PermissionRoute
                requiredPermissions={[PERMISSIONS.UNITS_UPDATE]}
              />
            }
          >
            <Route
              path="/unit-management/units/:id/edit"
              element={<UnitFormPage />}
            />
          </Route>
          <Route
            element={
              <PermissionRoute requiredPermissions={[PERMISSIONS.UNITS_VIEW]} />
            }
          >
            <Route path="/unit-management/shifts" element={<ShiftsPage />} />
          </Route>
          <Route
            element={
              <PermissionRoute
                requiredPermissions={[PERMISSIONS.UNITS_CREATE]}
              />
            }
          >
            <Route
              path="/unit-management/shifts/new"
              element={<ShiftFormPage />}
            />
          </Route>
          <Route
            element={
              <PermissionRoute
                requiredPermissions={[PERMISSIONS.UNITS_UPDATE]}
              />
            }
          >
            <Route
              path="/unit-management/shifts/:id/edit"
              element={<ShiftFormPage />}
            />
          </Route>
          <Route
            element={
              <PermissionRoute
                requiredPermissions={[PERMISSIONS.UNIT_TYPES_VIEW]}
              />
            }
          >
            <Route
              path="/unit-management/unit-types"
              element={<UnitManagementPage kind="unitTypes" />}
            />
          </Route>
          <Route
            element={
              <PermissionRoute
                requiredPermissions={[PERMISSIONS.UNIT_TYPES_CREATE]}
              />
            }
          >
            <Route
              path="/unit-management/unit-types/new"
              element={<UnitTypeFormPage />}
            />
          </Route>
          <Route
            element={
              <PermissionRoute
                requiredPermissions={[PERMISSIONS.UNIT_TYPES_UPDATE]}
              />
            }
          >
            <Route
              path="/unit-management/unit-types/:id/edit"
              element={<UnitTypeFormPage />}
            />
          </Route>
          <Route
            element={
              <PermissionRoute
                requiredPermissions={[PERMISSIONS.FIRE_STATIONS_VIEW]}
              />
            }
          >
            <Route
              path="/unit-management/fire-stations"
              element={<UnitManagementPage kind="fireStations" />}
            />
          </Route>
          <Route
            element={
              <PermissionRoute
                requiredPermissions={[PERMISSIONS.FIRE_STATIONS_CREATE]}
              />
            }
          >
            <Route
              path="/unit-management/fire-stations/new"
              element={<FireStationFormPage />}
            />
          </Route>
          <Route
            element={
              <PermissionRoute
                requiredPermissions={[PERMISSIONS.FIRE_STATIONS_UPDATE]}
              />
            }
          >
            <Route
              path="/unit-management/fire-stations/:id/edit"
              element={<FireStationFormPage />}
            />
          </Route>
        </Route>
      </Route>
    </Route>
  </>
);
