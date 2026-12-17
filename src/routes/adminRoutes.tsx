import { Route } from "react-router-dom";
import { lazyWithRetry as lazy } from "../utils/lazyWithRetry";
import {
  AdminLayout,
  AdminProtectedRoute,
  PermissionRoute,
} from "../components/layout";
import { PERMISSIONS } from "../constants/permissions";
import TemplateFormPage from "../pages/admin/templates/TemplateFormPage";

// Lazy pages are imported from their own files (NOT the barrel) so Rollup can
// emit a per-page chunk.
const ActionLogsPage = lazy(() =>
  import("../pages/admin/ActionLogsPage").then((m) => ({
    default: m.ActionLogsPage,
  })),
);
const AdminDashboard = lazy(() =>
  import("../pages/admin/AdminDashboard").then((m) => ({
    default: m.AdminDashboard,
  })),
);
const ApplicationLinksPage = lazy(
  () => import("../pages/admin/ApplicationLinksPage"),
);
const CategoriesPage = lazy(() => import("../pages/admin/CategoriesPage"));
const ClassificationsPage = lazy(() =>
  import("../pages/admin/ClassificationsPage").then((m) => ({
    default: m.ClassificationsPage,
  })),
);
const DepartmentDetailPage = lazy(() =>
  import("../pages/admin/DepartmentDetailPage").then((m) => ({
    default: m.DepartmentDetailPage,
  })),
);
const DepartmentsPage = lazy(() =>
  import("../pages/admin/DepartmentsPage").then((m) => ({
    default: m.DepartmentsPage,
  })),
);
const EoTypeDesignerPage = lazy(() =>
  import("../pages/admin/EoTypeDesignerPage").then((m) => ({
    default: m.EoTypeDesignerPage,
  })),
);
const EoTypesPage = lazy(() =>
  import("../pages/admin/EoTypesPage").then((m) => ({
    default: m.EoTypesPage,
  })),
);
const ErrorLogDetailPage = lazy(() =>
  import("../pages/admin/ErrorLogDetailPage").then((m) => ({
    default: m.ErrorLogDetailPage,
  })),
);
const ErrorLogsPage = lazy(() =>
  import("../pages/admin/ErrorLogsPage").then((m) => ({
    default: m.ErrorLogsPage,
  })),
);
const EscalationConfigPage = lazy(() => import("../pages/admin/EsclationPage"));
const IntegrationScriptsPage = lazy(() =>
  import("../pages/admin/IntegrationScriptsPage").then((m) => ({
    default: m.IntegrationScriptsPage,
  })),
);
const IntegrationVariablesPage = lazy(() =>
  import("../pages/admin/IntegrationVariablesPage").then((m) => ({
    default: m.IntegrationVariablesPage,
  })),
);
const LicensePage = lazy(() =>
  import("../pages/admin/LicensePage").then((m) => ({
    default: m.LicensePage,
  })),
);
const LocationMapPage = lazy(() => import("../pages/admin/LocationMapPage"));
const LocationsPage = lazy(() =>
  import("../pages/admin/LocationsPage").then((m) => ({
    default: m.LocationsPage,
  })),
);
const LookupsPage = lazy(() =>
  import("../pages/admin/LookupsPage").then((m) => ({
    default: m.LookupsPage,
  })),
);
const MOMRAIntegrationPage = lazy(() =>
  import("../pages/admin/MOMRAIntegrationPage").then((m) => ({
    default: m.MOMRAIntegrationPage,
  })),
);
const PermissionsPage = lazy(() =>
  import("../pages/admin/PermissionsPage").then((m) => ({
    default: m.PermissionsPage,
  })),
);
const RoleCreatePage = lazy(() =>
  import("../pages/admin/RoleCreatePage").then((m) => ({
    default: m.RoleCreatePage,
  })),
);
const RoleEditPage = lazy(() =>
  import("../pages/admin/RoleEditPage").then((m) => ({
    default: m.RoleEditPage,
  })),
);
const RolesPage = lazy(() =>
  import("../pages/admin/RolesPage").then((m) => ({ default: m.RolesPage })),
);
const SettingsManagementPage = lazy(() =>
  import("../pages/admin/SettingsManagementPage").then((m) => ({
    default: m.SettingsManagementPage,
  })),
);
const TemplatesPage = lazy(
  () => import("../pages/admin/templates/TemplatesPage"),
);
const UsersPage = lazy(() =>
  import("../pages/admin/UsersPage").then((m) => ({ default: m.UsersPage })),
);
const WebhookConfigPage = lazy(() =>
  import("../pages/admin/WebhookConfigPage").then((m) => ({
    default: m.WebhookConfigPage,
  })),
);

/** Admin routes. */
export const adminRoutes = (
  <>
    {/* Admin routes */}
    <Route element={<AdminProtectedRoute />}>
      <Route element={<AdminLayout />}>
        {/* Admin dashboard - requires dashboard:admin permission */}
        <Route
          element={
            <PermissionRoute
              requiredPermissions={[PERMISSIONS.DASHBOARD_ADMIN]}
            />
          }
        >
          <Route path="/admin" element={<AdminDashboard />} />
        </Route>
        {/* User management - requires users:view permission */}
        <Route
          element={
            <PermissionRoute requiredPermissions={[PERMISSIONS.USERS_VIEW]} />
          }
        >
          <Route path="/admin/users" element={<UsersPage />} />
        </Route>
        {/* Role management - requires roles:view permission */}
        <Route
          element={
            <PermissionRoute requiredPermissions={[PERMISSIONS.ROLES_VIEW]} />
          }
        >
          <Route path="/admin/roles" element={<RolesPage />} />
        </Route>
        <Route
          element={
            <PermissionRoute requiredPermissions={[PERMISSIONS.ROLES_CREATE]} />
          }
        >
          <Route path="/admin/roles/new" element={<RoleCreatePage />} />
        </Route>
        <Route
          element={
            <PermissionRoute requiredPermissions={[PERMISSIONS.ROLES_UPDATE]} />
          }
        >
          <Route path="/admin/roles/:id/edit" element={<RoleEditPage />} />
        </Route>
        {/* Permission management - requires permissions:view permission */}
        <Route
          element={
            <PermissionRoute
              requiredPermissions={[PERMISSIONS.PERMISSIONS_VIEW]}
            />
          }
        >
          <Route path="/admin/permissions" element={<PermissionsPage />} />
        </Route>
        {/* Department management - requires departments:view permission */}
        <Route
          element={
            <PermissionRoute
              requiredPermissions={[PERMISSIONS.DEPARTMENTS_VIEW]}
            />
          }
        >
          <Route path="/admin/departments" element={<DepartmentsPage />} />
          <Route
            path="/admin/departments/:id"
            element={<DepartmentDetailPage />}
          />
        </Route>
        {/* Location management - requires locations:view permission */}
        <Route
          element={
            <PermissionRoute
              requiredPermissions={[PERMISSIONS.LOCATIONS_VIEW]}
            />
          }
        >
          <Route path="/admin/locations" element={<LocationsPage />} />
          <Route path="/admin/locations/map" element={<LocationMapPage />} />
        </Route>
        {/* Classification management - requires classifications:view permission */}
        <Route
          element={
            <PermissionRoute
              requiredPermissions={[PERMISSIONS.CLASSIFICATIONS_VIEW]}
            />
          }
        >
          <Route
            path="/admin/classifications"
            element={<ClassificationsPage />}
          />
        </Route>
        {/* Category (goal) management - requires categories:view permission */}
        <Route
          element={
            <PermissionRoute
              requiredPermissions={[PERMISSIONS.CATEGORIES_VIEW]}
            />
          }
        >
          <Route path="/admin/categories" element={<CategoriesPage />} />
        </Route>
        {/* Action logs - requires action-logs:view permission */}
        <Route
          element={
            <PermissionRoute
              requiredPermissions={[PERMISSIONS.ACTION_LOGS_VIEW]}
            />
          }
        >
          <Route path="/admin/action-logs" element={<ActionLogsPage />} />
        </Route>
        {/* Error log - requires error-logs:view permission */}
        <Route
          element={
            <PermissionRoute
              requiredPermissions={[PERMISSIONS.ERROR_LOGS_VIEW]}
            />
          }
        >
          <Route path="/admin/error-logs" element={<ErrorLogsPage />} />
          <Route
            path="/admin/error-logs/:id"
            element={<ErrorLogDetailPage />}
          />
        </Route>
        {/* Lookups - requires lookups:view permission */}
        <Route
          element={
            <PermissionRoute requiredPermissions={[PERMISSIONS.LOOKUPS_VIEW]} />
          }
        >
          <Route path="/admin/lookups" element={<LookupsPage />} />
        </Route>
        {/* Application Links - requires application-links:view permission */}
        <Route
          element={
            <PermissionRoute
              requiredPermissions={[PERMISSIONS.APPLICATION_LINKS_VIEW]}
            />
          }
        >
          <Route
            path="/admin/application-links"
            element={<ApplicationLinksPage />}
          />
        </Route>
        {/* Integration routes */}
        <Route
          path="/admin/integration-variables"
          element={<IntegrationVariablesPage />}
        />
        <Route
          path="/admin/integration-scripts"
          element={<IntegrationScriptsPage />}
        />
        <Route
          path="/admin/momra-integration"
          element={<MOMRAIntegrationPage />}
        />
        <Route path="/admin/webhook-configs" element={<WebhookConfigPage />} />
        {/* Settings - requires settings:update permission */}
        <Route
          element={
            <PermissionRoute
              requiredPermissions={[PERMISSIONS.SETTINGS_UPDATE]}
            />
          }
        >
          <Route path="/admin/settings" element={<SettingsManagementPage />} />
        </Route>
        <Route
          element={
            <PermissionRoute requiredPermissions={[PERMISSIONS.LICENSE_VIEW]} />
          }
        >
          <Route path="/admin/license" element={<LicensePage />} />
        </Route>

        <Route
          path="/admin/escalation-groups"
          element={<EscalationConfigPage />}
        />

        <Route path="/admin/templates" element={<TemplatesPage />} />

        <Route path="/admin/templates/new" element={<TemplateFormPage />} />

        <Route path="/admin/templates/:id" element={<TemplateFormPage />} />

        {/* The EO record-type designer. Gated on
            eo:types:manage — the WRITE permission, which is
            what the designer exists to exercise. The catalogue
            READS are eo:view (Plan 3 widened them so the record
            forms render for a plain EO user), so this gate is
            strictly narrower than the API's and no page-level
            permission check is repeated inside the pages: one
            that could never be false is not a guard. */}
        <Route
          element={
            <PermissionRoute
              requiredPermissions={[PERMISSIONS.EO_TYPES_MANAGE]}
            />
          }
        >
          <Route path="/admin/eo-record-types" element={<EoTypesPage />} />
          <Route
            path="/admin/eo-record-types/:id"
            element={<EoTypeDesignerPage />}
          />
        </Route>
      </Route>
    </Route>
  </>
);
