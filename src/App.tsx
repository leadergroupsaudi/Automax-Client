import { KPI_BULK_IMPORT_ENABLED } from "@/api/client";
import { Suspense } from "react";
import { lazyWithRetry as lazy } from "./utils/lazyWithRetry";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useParams,
  useLocation,
} from "react-router-dom";
import { ErrorBoundary } from "./components/common/ErrorBoundary";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { GlobalLoadingBar } from "./components/common/GlobalLoadingBar";
import { Toaster } from "sonner";
import { Loader2 } from "lucide-react";
import {
  MainLayout,
  AuthLayout,
  ProtectedRoute,
  AdminLayout,
  AdminProtectedRoute,
  PermissionRoute,
  IncidentLayout,
  DispatcherLayout,
  RequestLayout,
  WorkflowLayout,
  ComplaintsLayout,
  QueryLayout,
  CallCentreLayout,
  ReportsLayout,
  GoalLayout,
  EoLayout,
} from "./components/layout";
import { PERMISSIONS } from "./constants/permissions";
import { SettingsProvider } from "./contexts/SettingsContext";
// Eager: shell + auth + first-paint pages (load on every visit)
// Import each page directly: the "./pages" barrel re-exports every admin page
// and would pull them (and their heavy deps) into the initial bundle.
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { DashboardPage } from "./pages/DashboardPage";
import { ProfilePage } from "./pages/ProfilePage";
import { SettingsPage } from "./pages/SettingsPage";
import SSOCompletePage from "./pages/SSOCompletePage";
import { CitizenAuthLayout } from "./components/layout/CitizenAuthLayout";
import { CitizenLayout } from "./components/layout/CitizenLayout";
import { CitizenVerifyPage } from "./pages/CitizenverifyPage";
import { CitizenReportVerifyPage } from "./pages/CitizenReportVerifyPage";

const CitizenIncidentUpdatePage = lazy(() =>
  import("./pages/CitizenIncidentUpdatePage").then((m) => ({
    default: m.CitizenIncidentUpdatePage,
  })),
);
import { UserBootstrap } from "./components/common/UserBootstrap";
import { ForgotPasswordPage } from "./pages/ForgetPasswordPage";
import IncidentLister from "./components/incidents/IncidentLister";
import TemplateFormPage from "./pages/admin/templates/TemplateFormPage";
import { isNazahaClient } from "./utils/nazaha";

// Lazy: admin/feature pages — only fetched when navigated to.
// We import each page from its own file (NOT the barrel) so Rollup can emit a
// per-page chunk. Pages that re-export with `export const Foo` need the
// `.then(m => ({ default: m.Foo }))` re-wrap; pages with `export default`
// can be imported directly.
const AdminDashboard = lazy(() =>
  import("./pages/admin/AdminDashboard").then((m) => ({
    default: m.AdminDashboard,
  })),
);
const UsersPage = lazy(() =>
  import("./pages/admin/UsersPage").then((m) => ({ default: m.UsersPage })),
);
const RolesPage = lazy(() =>
  import("./pages/admin/RolesPage").then((m) => ({ default: m.RolesPage })),
);
const RoleCreatePage = lazy(() =>
  import("./pages/admin/RoleCreatePage").then((m) => ({
    default: m.RoleCreatePage,
  })),
);
const RoleEditPage = lazy(() =>
  import("./pages/admin/RoleEditPage").then((m) => ({
    default: m.RoleEditPage,
  })),
);
const PermissionsPage = lazy(() =>
  import("./pages/admin/PermissionsPage").then((m) => ({
    default: m.PermissionsPage,
  })),
);
const DepartmentsPage = lazy(() =>
  import("./pages/admin/DepartmentsPage").then((m) => ({
    default: m.DepartmentsPage,
  })),
);
const DepartmentDetailPage = lazy(() =>
  import("./pages/admin/DepartmentDetailPage").then((m) => ({
    default: m.DepartmentDetailPage,
  })),
);
const LocationsPage = lazy(() =>
  import("./pages/admin/LocationsPage").then((m) => ({
    default: m.LocationsPage,
  })),
);
const LocationMapPage = lazy(() => import("./pages/admin/LocationMapPage"));
const ClassificationsPage = lazy(() =>
  import("./pages/admin/ClassificationsPage").then((m) => ({
    default: m.ClassificationsPage,
  })),
);
const CategoriesPage = lazy(() => import("./pages/admin/CategoriesPage"));
const ErrorLogsPage = lazy(() =>
  import("./pages/admin/ErrorLogsPage").then((m) => ({
    default: m.ErrorLogsPage,
  })),
);
const ErrorLogDetailPage = lazy(() =>
  import("./pages/admin/ErrorLogDetailPage").then((m) => ({
    default: m.ErrorLogDetailPage,
  })),
);
const ActionLogsPage = lazy(() =>
  import("./pages/admin/ActionLogsPage").then((m) => ({
    default: m.ActionLogsPage,
  })),
);
const WorkflowsPage = lazy(() =>
  import("./pages/admin/WorkflowsPage").then((m) => ({
    default: m.WorkflowsPage,
  })),
);
const WorkflowDesignerPage = lazy(() =>
  import("./pages/admin/WorkflowDesignerPage").then((m) => ({
    default: m.WorkflowDesignerPage,
  })),
);
const IncidentsPage = lazy(() =>
  import("./pages/admin/IncidentsPage").then((m) => ({
    default: m.IncidentsPage,
  })),
);
const IncidentCreatePage = lazy(() =>
  import("./pages/admin/IncidentCreatePage").then((m) => ({
    default: m.IncidentCreatePage,
  })),
);
// Nazaha create and edit pages, used instead of the generic ones
const NazahaIncidentCreatePage = lazy(() =>
  import("./pages/admin/NazahaIncidentForm").then((m) => ({
    default: m.NazahaIncidentCreatePage,
  })),
);
const NazahaIncidentEditPage = lazy(() =>
  import("./pages/admin/NazahaIncidentForm").then((m) => ({
    default: m.NazahaIncidentEditPage,
  })),
);
const NazahaIncidentDraftPage = lazy(() =>
  import("./pages/admin/NazahaIncidentForm").then((m) => ({
    default: m.NazahaIncidentDraftPage,
  })),
);
const MyDraftsPage = lazy(() =>
  import("./pages/incidents/MyDraftsPage").then((m) => ({
    default: m.MyDraftsPage,
  })),
);
const IncidentEditPage = lazy(() =>
  import("./pages/admin/IncidentEditPage").then((m) => ({
    default: m.IncidentEditPage,
  })),
);
const IncidentDetailPage = lazy(() =>
  import("./pages/admin/IncidentDetailPage").then((m) => ({
    default: m.IncidentDetailPage,
  })),
);
// New isolated incidents list view (src/pages/incidents) — existing
// incident components untouched. Reuses same APIs + IncidentLayout.
const IncidentsListPage = lazy(() =>
  import("./pages/incidents/ListPage").then((m) => ({
    default: m.IncidentsListPage,
  })),
);

// Client-gated incident experience: the EPM940 client renders the new
// split-view incidents page, every other client keeps the legacy pages.
const isEPM940Client =
  window.APP_CONFIG?.CLIENT === "EPM940" ||
  import.meta.env.VITE_CLIENT === "EPM940";

// Keyed by draft id so switching drafts remounts a clean form.
function IncidentDraftRoute() {
  const { draftId } = useParams();
  return isNazahaClient ? (
    <NazahaIncidentDraftPage key={draftId} />
  ) : (
    <IncidentCreatePage key={draftId} />
  );
}

function IncidentDetailsRoute() {
  const { id } = useParams();
  const location = useLocation();
  // The new design has no standalone details page — deep links land on the
  // split view with the incident preselected via ?id=.
  // Preserve search params (e.g., ?action=reopen) for the new page.
  if (isEPM940Client && id) {
    const search = location.search ? `&${location.search.slice(1)}` : "";
    return <Navigate to={`/incidents?id=${id}${search}`} replace />;
  }
  return <IncidentDetailPage />;
}
const DispatcherListPage = lazy(() =>
  import("./pages/dispatcher/ListPage").then((m) => ({
    default: m.DispatcherListPage,
  })),
);
const UnitManagementPage = lazy(() =>
  import("./pages/dispatcher/UnitManagementPage").then((m) => ({
    default: m.UnitManagementPage,
  })),
);
const UnitFormPage = lazy(() =>
  import("./pages/dispatcher/UnitFormPage").then((m) => ({
    default: m.UnitFormPage,
  })),
);
const UnitTypeFormPage = lazy(() =>
  import("./pages/dispatcher/UnitTypeFormPage").then((m) => ({
    default: m.UnitTypeFormPage,
  })),
);
const FireStationFormPage = lazy(() =>
  import("./pages/dispatcher/FireStationFormPage").then((m) => ({
    default: m.FireStationFormPage,
  })),
);
const IncidentFeedbackPage = lazy(() =>
  import("./pages/IncidentFeedbackPage").then((m) => ({
    default: m.CitizenIncidentFeedbackPage,
  })),
);
const MyIncidentsPage = lazy(() =>
  import("./pages/admin/MyIncidentsPage").then((m) => ({
    default: m.MyIncidentsPage,
  })),
);
const RequestsPage = lazy(() =>
  import("./pages/admin/RequestsPage").then((m) => ({
    default: m.RequestsPage,
  })),
);
const RequestDetailPage = lazy(() =>
  import("./pages/admin/RequestDetailPage").then((m) => ({
    default: m.RequestDetailPage,
  })),
);
const MyRequestsPage = lazy(() =>
  import("./pages/admin/MyRequestsPage").then((m) => ({
    default: m.MyRequestsPage,
  })),
);
const ComplaintsPage = lazy(() =>
  import("./pages/admin/ComplaintsPage").then((m) => ({
    default: m.ComplaintsPage,
  })),
);
const ComplaintDetailPage = lazy(() =>
  import("./pages/admin/ComplaintDetailPage").then((m) => ({
    default: m.ComplaintDetailPage,
  })),
);
const QueriesPage = lazy(() =>
  import("./pages/admin/QueriesPage").then((m) => ({
    default: m.QueriesPage,
  })),
);
const QueryDetailPage = lazy(() =>
  import("./pages/admin/QueryDetailPage").then((m) => ({
    default: m.QueryDetailPage,
  })),
);
const ReportBuilderPage = lazy(() => import("./pages/admin/ReportBuilderPage"));
const ReportTemplatesPage = lazy(
  () => import("./pages/admin/ReportTemplatesPage"),
);
const ReportTemplatesListPage = lazy(
  () => import("./pages/admin/ReportTemplatesListPage"),
);
const ReportTemplateBuilderPage = lazy(
  () => import("./pages/admin/ReportTemplateBuilderPage"),
);
const LookupsPage = lazy(() =>
  import("./pages/admin/LookupsPage").then((m) => ({
    default: m.LookupsPage,
  })),
);
const ApplicationLinksPage = lazy(
  () => import("./pages/admin/ApplicationLinksPage"),
);
const SettingsManagementPage = lazy(() =>
  import("./pages/admin/SettingsManagementPage").then((m) => ({
    default: m.SettingsManagementPage,
  })),
);
const LicensePage = lazy(() =>
  import("./pages/admin/LicensePage").then((m) => ({
    default: m.LicensePage,
  })),
);
const IntegrationVariablesPage = lazy(() =>
  import("./pages/admin/IntegrationVariablesPage").then((m) => ({
    default: m.IntegrationVariablesPage,
  })),
);
const IntegrationScriptsPage = lazy(() =>
  import("./pages/admin/IntegrationScriptsPage").then((m) => ({
    default: m.IntegrationScriptsPage,
  })),
);
const MOMRAIntegrationPage = lazy(() =>
  import("./pages/admin/MOMRAIntegrationPage").then((m) => ({
    default: m.MOMRAIntegrationPage,
  })),
);
const WebhookConfigPage = lazy(() =>
  import("./pages/admin/WebhookConfigPage").then((m) => ({
    default: m.WebhookConfigPage,
  })),
);
const CallCentrePage = lazy(() =>
  import("./pages/admin/CallCentrePage").then((m) => ({
    default: m.CallCentrePage,
  })),
);
const CallHistory = lazy(() =>
  import("./pages/admin/components/CallHistory").then((m) => ({
    default: m.CallHistory,
  })),
);
const CallRecordingHistoryPage = lazy(() =>
  import("./pages/admin/CallRecordingHistoryPage").then((m) => ({
    default: m.CallRecordingHistoryPage,
  })),
);
const EmailPage = lazy(() =>
  import("./pages/admin/EmailPage").then((m) => ({ default: m.EmailPage })),
);
const SMSPage = lazy(() =>
  import("./pages/admin/SMSPage").then((m) => ({ default: m.SMSPage })),
);
const CommunicationsPage = lazy(() =>
  import("./pages/admin/CommunicationsPage").then((m) => ({
    default: m.CommunicationsPage,
  })),
);
const GoalsPage = lazy(() =>
  import("./pages/admin/GoalsPage").then((m) => ({ default: m.GoalsPage })),
);

// Executive Office (EO) record platform
const EoTypesPage = lazy(() =>
  import("./pages/admin/EoTypesPage").then((m) => ({
    default: m.EoTypesPage,
  })),
);
const EoTypeDesignerPage = lazy(() =>
  import("./pages/admin/EoTypeDesignerPage").then((m) => ({
    default: m.EoTypeDesignerPage,
  })),
);
const EoRecordsPage = lazy(() =>
  import("./pages/eo/EoRecordsPage").then((m) => ({
    default: m.EoRecordsPage,
  })),
);
const EoExecutiveTrackerPage = lazy(() =>
  import("./pages/eo/EoExecutiveTrackerPage").then((m) => ({
    default: m.EoExecutiveTrackerPage,
  })),
);
const EoRecordDetailPage = lazy(() =>
  import("./pages/eo/EoRecordDetailPage").then((m) => ({
    default: m.EoRecordDetailPage,
  })),
);
const EoRecordCreatePage = lazy(() =>
  import("./pages/eo/EoRecordCreatePage").then((m) => ({
    default: m.EoRecordCreatePage,
  })),
);
const EoRecordEditPage = lazy(() =>
  import("./pages/eo/EoRecordEditPage").then((m) => ({
    default: m.EoRecordEditPage,
  })),
);
const GoalDetailPage = lazy(() => import("./pages/admin/GoalDetailPage"));
const GoalCreatePage = lazy(() =>
  import("./pages/admin/GoalCreatePage").then((m) => ({
    default: m.GoalCreatePage,
  })),
);
const GoalEditPage = lazy(() =>
  import("./pages/admin/GoalEditPage").then((m) => ({
    default: m.GoalEditPage,
  })),
);
const GoalApprovalsPage = lazy(() => import("./pages/admin/GoalApprovalsPage"));
const GoalTemplatesPage = lazy(() =>
  import("./pages/admin/GoalTemplatesPage").then((m) => ({
    default: m.GoalTemplatesPage,
  })),
);
const DocumentsPage = lazy(() =>
  import("./pages/admin/DocumentsPage").then((m) => ({
    default: m.DocumentsPage,
  })),
);
const MetricImportBatchesPage = lazy(
  () => import("./pages/admin/MetricImportBatchesPage"),
);
const MetricImportBatchDetailPage = lazy(
  () => import("./pages/admin/MetricImportBatchDetailPage"),
);
const GoalAnalyticsPage = lazy(() => import("./pages/admin/GoalAnalyticsPage"));
const OKRAlignmentPage = lazy(() => import("./pages/admin/OKRAlignmentPage"));
const ReviewCyclesPage = lazy(() =>
  import("./pages/admin/ReviewCyclesPage").then((m) => ({
    default: m.ReviewCyclesPage,
  })),
);
const ReviewCycleDetailPage = lazy(() =>
  import("./pages/admin/ReviewCycleDetailPage").then((m) => ({
    default: m.ReviewCycleDetailPage,
  })),
);
const MyReviewPage = lazy(() =>
  import("./pages/admin/MyReviewPage").then((m) => ({
    default: m.MyReviewPage,
  })),
);
const ReviewAssignmentPage = lazy(() =>
  import("./pages/admin/ReviewAssignmentPage").then((m) => ({
    default: m.ReviewAssignmentPage,
  })),
);
const EscalationConfigPage = lazy(() => import("./pages/admin/EsclationPage"));
const QualityAuditPage = lazy(() => import("./pages/admin/QualityAuditPage"));
const TemplatesPage = lazy(
  () => import("./pages/admin/templates/TemplatesPage"),
);
const KpiDashboardPage = lazy(() =>
  import("./pages/admin/kpi/KpiDashboardPage").then((m) => ({
    default: m.KpiDashboardPage,
  })),
);
const KpiMasterDataPage = lazy(() =>
  import("./pages/admin/kpi/KpiMasterDataPage").then((m) => ({
    default: m.KpiMasterDataPage,
  })),
);
const KpiMasterDataImportPage = lazy(() =>
  import("./pages/admin/kpi/KpiMasterDataImportPage").then((m) => ({
    default: m.KpiMasterDataImportPage,
  })),
);
const AwardCriterionDetailPage = lazy(() =>
  import("./pages/admin/kpi/AwardCriterionDetailPage").then((m) => ({
    default: m.AwardCriterionDetailPage,
  })),
);
const AwardSubCriterionDetailPage = lazy(() =>
  import("./pages/admin/kpi/AwardSubCriterionDetailPage").then((m) => ({
    default: m.AwardSubCriterionDetailPage,
  })),
);
const OperationalObjectiveDetailPage = lazy(() =>
  import("./pages/admin/kpi/OperationalObjectiveDetailPage").then((m) => ({
    default: m.OperationalObjectiveDetailPage,
  })),
);
const ProcessDetailPage = lazy(() =>
  import("./pages/admin/kpi/ProcessDetailPage").then((m) => ({
    default: m.ProcessDetailPage,
  })),
);
const KpiDictionaryImportPage = lazy(() =>
  import("./pages/admin/kpi/KpiDictionaryImportPage").then((m) => ({
    default: m.KpiDictionaryImportPage,
  })),
);
const KpiMetricsImportPage = lazy(() =>
  import("./pages/admin/kpi/KpiMetricsImportPage").then((m) => ({
    default: m.KpiMetricsImportPage,
  })),
);
const KpiTargetsImportPage = lazy(() =>
  import("./pages/admin/kpi/KpiTargetsImportPage").then((m) => ({
    default: m.KpiTargetsImportPage,
  })),
);
const KpiDictionaryPage = lazy(() =>
  import("./pages/admin/kpi/KpiDictionaryPage").then((m) => ({
    default: m.KpiDictionaryPage,
  })),
);
const KpiDictionaryDetailPage = lazy(() =>
  import("./pages/admin/kpi/KpiDictionaryDetailPage").then((m) => ({
    default: m.KpiDictionaryDetailPage,
  })),
);
const KpiDictionaryFormPage = lazy(() =>
  import("./pages/admin/kpi/KpiDictionaryFormPage").then((m) => ({
    default: m.KpiDictionaryFormPage,
  })),
);
const KpiDictionaryFormOperationalPage = lazy(() =>
  import("./pages/admin/kpi/KpiDictionaryFormOperationalPage").then((m) => ({
    default: m.KpiDictionaryFormOperationalPage,
  })),
);
const KpiDictionaryFormAwardPage = lazy(() =>
  import("./pages/admin/kpi/KpiDictionaryFormAwardPage").then((m) => ({
    default: m.KpiDictionaryFormAwardPage,
  })),
);
const KpiCardPage = lazy(() =>
  import("./pages/admin/kpi/KpiCardPage").then((m) => ({
    default: m.KpiCardPage,
  })),
);
const KpiSingleDashboardPage = lazy(() =>
  import("./pages/admin/kpi/KpiSingleDashboardPage").then((m) => ({
    default: m.KpiSingleDashboardPage,
  })),
);
const KpiPerformancePage = lazy(() =>
  import("./pages/admin/kpi/KpiPerformancePage").then((m) => ({
    default: m.KpiPerformancePage,
  })),
);
const KpiPerformanceDetailPage = lazy(() =>
  import("./pages/admin/kpi/KpiPerformanceDetailPage").then((m) => ({
    default: m.KpiPerformanceDetailPage,
  })),
);

const KpiTargetsPage = lazy(() =>
  import("./pages/admin/kpi/KpiTargetsPage").then((m) => ({
    default: m.KpiTargetsPage,
  })),
);

const KpiBenchmarkPage = lazy(() =>
  import("./pages/admin/kpi/KpiBenchmarkPage").then((m) => ({
    default: m.KpiBenchmarkPage,
  })),
);

const KpiSegmentationPage = lazy(() =>
  import("./pages/admin/kpi/KpiSegmentationPage").then((m) => ({
    default: m.KpiSegmentationPage,
  })),
);

const KpiReportPage = lazy(() =>
  import("./pages/admin/kpi/KpiReportPage").then((m) => ({
    default: m.KpiReportPage,
  })),
);

const KpiPerformanceBandsPage = lazy(() =>
  import("./pages/admin/kpi/KpiPerformanceBandsPage").then((m) => ({
    default: m.KpiPerformanceBandsPage,
  })),
);

const KpiEntriesPage = lazy(() =>
  import("./pages/admin/kpi/KpiEntriesPage").then((m) => ({
    default: m.KpiEntriesPage,
  })),
);

const KpiApprovalsPage = lazy(() =>
  import("./pages/admin/kpi/KpiApprovalsPage").then((m) => ({
    default: m.KpiApprovalsPage,
  })),
);
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function RouteFallback() {
  return (
    <div className="flex h-[60vh] w-full items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-slate-500 dark:text-slate-400" />
    </div>
  );
}

function App() {
  const enableSignup =
    (window.APP_CONFIG?.ENABLE_SIGNUP ?? import.meta.env.VITE_ENABLE_SIGNUP) !==
    "false";

  return (
    <QueryClientProvider client={queryClient}>
      <SettingsProvider>
        <Toaster position="top-right" richColors closeButton />
        <GlobalLoadingBar />
        <BrowserRouter
          basename={
            window.APP_CONFIG?.BASE_PATH ||
            import.meta.env.VITE_BASE_PATH ||
            "/"
          }
        >
          <UserBootstrap>
            <ErrorBoundary>
              <Suspense fallback={<RouteFallback />}>
                <Routes>
                  {/* Auth routes */}
                  <Route element={<AuthLayout />}>
                    <Route path="/login" element={<LoginPage />} />
                    <Route
                      path="/register"
                      element={
                        enableSignup ? (
                          <RegisterPage />
                        ) : (
                          <Navigate to="/login" replace />
                        )
                      }
                    />
                    <Route
                      path="/forgot-password"
                      element={<ForgotPasswordPage />}
                    />
                  </Route>

                  {/* SSO complete — public, bootstraps its own auth from URL params */}
                  <Route path="/sso-complete" element={<SSOCompletePage />} />
                  <Route
                    path="/feedback/:incidentId"
                    element={<IncidentFeedbackPage />}
                  />

                  {/* Protected routes */}
                  <Route element={<MainLayout />}>
                    <Route element={<ProtectedRoute />}>
                      <Route path="/dashboard" element={<DashboardPage />} />
                      <Route path="/profile" element={<ProfilePage />} />
                      <Route path="/settings" element={<SettingsPage />} />
                    </Route>
                  </Route>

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
                          <PermissionRoute
                            requiredPermissions={[PERMISSIONS.USERS_VIEW]}
                          />
                        }
                      >
                        <Route path="/admin/users" element={<UsersPage />} />
                      </Route>
                      {/* Role management - requires roles:view permission */}
                      <Route
                        element={
                          <PermissionRoute
                            requiredPermissions={[PERMISSIONS.ROLES_VIEW]}
                          />
                        }
                      >
                        <Route path="/admin/roles" element={<RolesPage />} />
                      </Route>
                      <Route
                        element={
                          <PermissionRoute
                            requiredPermissions={[PERMISSIONS.ROLES_CREATE]}
                          />
                        }
                      >
                        <Route
                          path="/admin/roles/new"
                          element={<RoleCreatePage />}
                        />
                      </Route>
                      <Route
                        element={
                          <PermissionRoute
                            requiredPermissions={[PERMISSIONS.ROLES_UPDATE]}
                          />
                        }
                      >
                        <Route
                          path="/admin/roles/:id/edit"
                          element={<RoleEditPage />}
                        />
                      </Route>
                      {/* Permission management - requires permissions:view permission */}
                      <Route
                        element={
                          <PermissionRoute
                            requiredPermissions={[PERMISSIONS.PERMISSIONS_VIEW]}
                          />
                        }
                      >
                        <Route
                          path="/admin/permissions"
                          element={<PermissionsPage />}
                        />
                      </Route>
                      {/* Department management - requires departments:view permission */}
                      <Route
                        element={
                          <PermissionRoute
                            requiredPermissions={[PERMISSIONS.DEPARTMENTS_VIEW]}
                          />
                        }
                      >
                        <Route
                          path="/admin/departments"
                          element={<DepartmentsPage />}
                        />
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
                        <Route
                          path="/admin/locations"
                          element={<LocationsPage />}
                        />
                        <Route
                          path="/admin/locations/map"
                          element={<LocationMapPage />}
                        />
                      </Route>
                      {/* Classification management - requires classifications:view permission */}
                      <Route
                        element={
                          <PermissionRoute
                            requiredPermissions={[
                              PERMISSIONS.CLASSIFICATIONS_VIEW,
                            ]}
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
                        <Route
                          path="/admin/categories"
                          element={<CategoriesPage />}
                        />
                      </Route>
                      {/* Action logs - requires action-logs:view permission */}
                      <Route
                        element={
                          <PermissionRoute
                            requiredPermissions={[PERMISSIONS.ACTION_LOGS_VIEW]}
                          />
                        }
                      >
                        <Route
                          path="/admin/action-logs"
                          element={<ActionLogsPage />}
                        />
                      </Route>
                      {/* Error log - requires error-logs:view permission */}
                      <Route
                        element={
                          <PermissionRoute
                            requiredPermissions={[PERMISSIONS.ERROR_LOGS_VIEW]}
                          />
                        }
                      >
                        <Route
                          path="/admin/error-logs"
                          element={<ErrorLogsPage />}
                        />
                        <Route
                          path="/admin/error-logs/:id"
                          element={<ErrorLogDetailPage />}
                        />
                      </Route>
                      {/* Lookups - requires lookups:view permission */}
                      <Route
                        element={
                          <PermissionRoute
                            requiredPermissions={[PERMISSIONS.LOOKUPS_VIEW]}
                          />
                        }
                      >
                        <Route
                          path="/admin/lookups"
                          element={<LookupsPage />}
                        />
                      </Route>
                      {/* Application Links - requires application-links:view permission */}
                      <Route
                        element={
                          <PermissionRoute
                            requiredPermissions={[
                              PERMISSIONS.APPLICATION_LINKS_VIEW,
                            ]}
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
                      <Route
                        path="/admin/webhook-configs"
                        element={<WebhookConfigPage />}
                      />
                      {/* Settings - requires settings:update permission */}
                      <Route
                        element={
                          <PermissionRoute
                            requiredPermissions={[PERMISSIONS.SETTINGS_UPDATE]}
                          />
                        }
                      >
                        <Route
                          path="/admin/settings"
                          element={<SettingsManagementPage />}
                        />
                      </Route>
                      <Route
                        element={
                          <PermissionRoute
                            requiredPermissions={[PERMISSIONS.LICENSE_VIEW]}
                          />
                        }
                      >
                        <Route
                          path="/admin/license"
                          element={<LicensePage />}
                        />
                      </Route>

                      <Route
                        path="/admin/escalation-groups"
                        element={<EscalationConfigPage />}
                      />

                      <Route
                        path="/admin/templates"
                        element={<TemplatesPage />}
                      />

                      <Route
                        path="/admin/templates/new"
                        element={<TemplateFormPage />}
                      />

                      <Route
                        path="/admin/templates/:id"
                        element={<TemplateFormPage />}
                      />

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
                        <Route
                          path="/admin/eo-record-types"
                          element={<EoTypesPage />}
                        />
                        <Route
                          path="/admin/eo-record-types/:id"
                          element={<EoTypeDesignerPage />}
                        />
                      </Route>
                    </Route>
                  </Route>

                  {/* Workflow routes - separate layout */}
                  <Route element={<AdminProtectedRoute />}>
                    <Route
                      element={
                        <PermissionRoute
                          requiredPermissions={[PERMISSIONS.WORKFLOWS_VIEW]}
                        />
                      }
                    >
                      <Route element={<WorkflowLayout />}>
                        <Route path="/workflows" element={<WorkflowsPage />} />
                        <Route
                          path="/workflows/:id"
                          element={<WorkflowDesignerPage />}
                        />
                      </Route>
                    </Route>
                  </Route>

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
                        <Route
                          path="/dispatcher/:id?"
                          element={<DispatcherListPage />}
                        />
                        <Route
                          element={
                            <PermissionRoute
                              requiredPermissions={[PERMISSIONS.UNITS_VIEW]}
                            />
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
                            <PermissionRoute
                              requiredPermissions={[
                                PERMISSIONS.UNIT_TYPES_VIEW,
                              ]}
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
                              requiredPermissions={[
                                PERMISSIONS.UNIT_TYPES_CREATE,
                              ]}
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
                              requiredPermissions={[
                                PERMISSIONS.UNIT_TYPES_UPDATE,
                              ]}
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
                              requiredPermissions={[
                                PERMISSIONS.FIRE_STATIONS_VIEW,
                              ]}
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
                              requiredPermissions={[
                                PERMISSIONS.FIRE_STATIONS_CREATE,
                              ]}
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
                              requiredPermissions={[
                                PERMISSIONS.FIRE_STATIONS_UPDATE,
                              ]}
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

                  {/* Incident routes - separate layout */}
                  <Route element={<AdminProtectedRoute />}>
                    <Route element={<IncidentLayout />}>
                      <Route
                        element={
                          <PermissionRoute
                            requiredPermissions={[
                              PERMISSIONS.QUALITY_AUDIT_VIEW,
                            ]}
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
                          element={
                            isEPM940Client ? (
                              <IncidentsListPage />
                            ) : (
                              <IncidentsPage />
                            )
                          }
                        />
                        <Route
                          path="/incidents/:id"
                          element={<IncidentDetailsRoute />}
                        />
                        <Route
                          path="/incidents/:id/edit"
                          element={
                            isNazahaClient ? (
                              <NazahaIncidentEditPage />
                            ) : (
                              <IncidentEditPage />
                            )
                          }
                        />
                      </Route>
                      <Route
                        element={
                          <PermissionRoute
                            requiredPermissions={[
                              PERMISSIONS.INCIDENTS_TRANSITION,
                            ]}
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
                        <Route
                          path="/incidents/:id/clone"
                          element={<IncidentCreatePage />}
                        />
                        <Route
                          path="/incidents/drafts"
                          element={<MyDraftsPage />}
                        />
                        <Route
                          path="/incidents/drafts/:draftId"
                          element={<IncidentDraftRoute />}
                        />
                      </Route>
                    </Route>
                  </Route>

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
                        <Route
                          path="/requests/:id"
                          element={<RequestDetailPage />}
                        />
                      </Route>
                      <Route
                        element={
                          <PermissionRoute
                            requiredPermissions={[
                              PERMISSIONS.REQUESTS_TRANSITION,
                            ]}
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
                        <Route
                          path="/complaints"
                          element={<ComplaintsPage />}
                        />
                        <Route
                          path="/complaints/my-assigned"
                          element={<ComplaintsPage listType="assigned" />}
                        />
                        <Route
                          path="/complaints/my-created"
                          element={<ComplaintsPage listType="created" />}
                        />
                        <Route
                          path="/complaints/:id"
                          element={<ComplaintDetailPage />}
                        />
                      </Route>
                    </Route>
                  </Route>

                  {/* Query routes - dedicated layout */}
                  <Route element={<AdminProtectedRoute />}>
                    <Route element={<QueryLayout />}>
                      {/* Base route requires view permission, page handles redirect if no view_all */}
                      <Route
                        element={
                          <PermissionRoute
                            requiredPermissions={[PERMISSIONS.QUERIES_VIEW]}
                          />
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
                        <Route
                          path="/queries/:id"
                          element={<QueryDetailPage />}
                        />
                      </Route>
                    </Route>
                  </Route>

                  {/* Reports routes - dedicated layout */}
                  <Route element={<AdminProtectedRoute />}>
                    <Route
                      element={
                        <PermissionRoute
                          requiredPermissions={[PERMISSIONS.REPORTS_VIEW]}
                        />
                      }
                    >
                      <Route element={<ReportsLayout />}>
                        <Route
                          path="/reports"
                          element={<ReportTemplatesPage />}
                        />
                        <Route
                          path="/reports/builder"
                          element={<ReportBuilderPage />}
                        />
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

                  {/* Call Centre Management - dedicated layout */}
                  <Route element={<AdminProtectedRoute />}>
                    <Route element={<CallCentreLayout />}>
                      <Route
                        path="/call-centre"
                        element={
                          <Navigate to="/call-centre/contacts" replace />
                        }
                      />
                      <Route
                        path="/call-centre/contacts"
                        element={<CallCentrePage />}
                      />
                      <Route
                        path="/call-centre/history"
                        element={<CallHistory />}
                      />
                      <Route
                        element={
                          <PermissionRoute
                            requiredPermissions={[
                              PERMISSIONS.CALL_RECORDING_HISTORY,
                            ]}
                          />
                        }
                      >
                        <Route
                          path="/call-centre/recording-history"
                          element={<CallRecordingHistoryPage />}
                        />
                      </Route>
                      <Route
                        element={
                          <PermissionRoute
                            requiredPermissions={[
                              PERMISSIONS.COMMUNICATION_TRACK_VIEW,
                            ]}
                          />
                        }
                      >
                        <Route
                          path="/call-centre/communications"
                          element={<CommunicationsPage />}
                        />
                      </Route>
                      <Route
                        path="/call-centre/email"
                        element={<EmailPage />}
                      />
                      <Route path="/call-centre/sms" element={<SMSPage />} />
                      {/* <Route path="/queries/:id" element={<QueryDetailPage />} /> */}
                    </Route>
                  </Route>

                  {/* Call Centre Management - dedicated layout */}
                  <Route element={<AdminProtectedRoute />}>
                    <Route element={<CallCentreLayout />}>
                      <Route
                        path="/call-centre"
                        element={
                          <Navigate to="/call-centre/contacts" replace />
                        }
                      />
                      <Route
                        path="/call-centre/contacts"
                        element={<CallCentrePage />}
                      />
                      <Route
                        path="/call-centre/history"
                        element={<CallHistory />}
                      />
                      <Route
                        element={
                          <PermissionRoute
                            requiredPermissions={[
                              PERMISSIONS.CALL_RECORDING_HISTORY,
                            ]}
                          />
                        }
                      >
                        <Route
                          path="/call-centre/recording-history"
                          element={<CallRecordingHistoryPage />}
                        />
                      </Route>
                      <Route
                        path="/call-centre/communications"
                        element={<CommunicationsPage />}
                      />
                      <Route
                        path="/call-centre/email"
                        element={<EmailPage />}
                      />
                      <Route path="/call-centre/sms" element={<SMSPage />} />
                      {/* <Route path="/queries/:id" element={<QueryDetailPage />} /> */}
                    </Route>
                  </Route>

                  {/* Goal Management routes - dedicated layout */}
                  <Route element={<AdminProtectedRoute />}>
                    <Route element={<GoalLayout />}>
                      <Route
                        element={
                          <PermissionRoute
                            requiredPermissions={[PERMISSIONS.GOALS_VIEW]}
                          />
                        }
                      >
                        <Route path="/goals" element={<GoalsPage />} />
                        <Route path="/goals/mine" element={<GoalsPage />} />
                        <Route
                          path="/goals/analytics"
                          element={<GoalAnalyticsPage />}
                        />
                        <Route
                          path="/goals/okr-alignment"
                          element={<OKRAlignmentPage />}
                        />
                        <Route path="/goals/new" element={<GoalCreatePage />} />
                        <Route
                          path="/goals/templates"
                          element={<GoalTemplatesPage />}
                        />
                        <Route
                          path="/goals/approvals"
                          element={<GoalApprovalsPage />}
                        />
                        <Route
                          path="/goals/documents"
                          element={<DocumentsPage />}
                        />
                        <Route
                          path="/goals/metric-batches"
                          element={<MetricImportBatchesPage />}
                        />
                        <Route
                          path="/goals/metric-batches/:id"
                          element={<MetricImportBatchDetailPage />}
                        />
                        <Route
                          path="/goals/reviews"
                          element={<ReviewCyclesPage />}
                        />
                        <Route
                          path="/goals/reviews/my-reviews"
                          element={<MyReviewPage />}
                        />
                        <Route
                          path="/goals/reviews/assignments/:id"
                          element={<ReviewAssignmentPage />}
                        />
                        <Route
                          path="/goals/reviews/:id"
                          element={<ReviewCycleDetailPage />}
                        />
                        <Route path="/goals/:id" element={<GoalDetailPage />} />
                        <Route
                          path="/goals/:id/edit"
                          element={<GoalEditPage />}
                        />
                      </Route>

                      {/* KPI routes — gated per the actual backend permission each
                          page's underlying list endpoint requires, not one blanket
                          Goals permission. Write actions are gated inside each page. */}
                      <Route
                        element={
                          <PermissionRoute
                            requiredPermissions={[PERMISSIONS.KPI_VIEW]}
                          />
                        }
                      >
                        <Route
                          path="/goals/kpi"
                          element={<KpiDashboardPage />}
                        />
                        <Route
                          path="/goals/kpi/dictionary"
                          element={<KpiDictionaryPage />}
                        />
                        <Route
                          path="/goals/kpi/dictionary/:type/:id"
                          element={<KpiDictionaryDetailPage />}
                        />
                        <Route
                          path="/goals/kpi/dictionary/:type/:id/card"
                          element={<KpiCardPage />}
                        />
                        <Route
                          path="/goals/kpi/dictionary/:type/:id/dashboard"
                          element={<KpiSingleDashboardPage />}
                        />
                        <Route
                          path="/goals/kpi/report"
                          element={<KpiReportPage />}
                        />
                        <Route
                          path="/goals/kpi/performance-bands"
                          element={<KpiPerformanceBandsPage />}
                        />
                        <Route
                          path="/goals/kpi/entries"
                          element={<KpiEntriesPage />}
                        />
                      </Route>

                      <Route
                        element={
                          <PermissionRoute
                            requiredPermissions={[PERMISSIONS.KPI_CREATE]}
                          />
                        }
                      >
                        <Route
                          path="/goals/kpi/dictionary/new"
                          element={<KpiDictionaryFormPage />}
                        />
                        <Route
                          path="/goals/kpi/dictionary/new/operational"
                          element={<KpiDictionaryFormOperationalPage />}
                        />
                        <Route
                          path="/goals/kpi/dictionary/new/award"
                          element={<KpiDictionaryFormAwardPage />}
                        />
                        {KPI_BULK_IMPORT_ENABLED && (
                          <>
                            <Route
                              path="/goals/kpi/dictionary/import"
                              element={<KpiDictionaryImportPage />}
                            />
                            <Route
                              path="/goals/kpi/metrics/import"
                              element={<KpiMetricsImportPage />}
                            />
                          </>
                        )}
                      </Route>

                      <Route
                        element={
                          <PermissionRoute
                            requiredPermissions={[PERMISSIONS.KPI_UPDATE]}
                          />
                        }
                      >
                        <Route
                          path="/goals/kpi/dictionary/:id/edit"
                          element={<KpiDictionaryFormPage />}
                        />
                        <Route
                          path="/goals/kpi/dictionary/operational/:id/edit"
                          element={<KpiDictionaryFormOperationalPage />}
                        />
                        <Route
                          path="/goals/kpi/dictionary/award/:id/edit"
                          element={<KpiDictionaryFormAwardPage />}
                        />
                      </Route>

                      <Route
                        element={
                          <PermissionRoute
                            requiredPermissions={[PERMISSIONS.GOALS_MANAGE]}
                          />
                        }
                      >
                        <Route
                          path="/goals/kpi/master-data"
                          element={<KpiMasterDataPage />}
                        />
                        <Route
                          path="/goals/kpi/master-data/import"
                          element={<KpiMasterDataImportPage />}
                        />
                        <Route
                          path="/goals/kpi/master-data/award-criteria/:id"
                          element={<AwardCriterionDetailPage />}
                        />
                        <Route
                          path="/goals/kpi/master-data/award-sub-criteria/:id"
                          element={<AwardSubCriterionDetailPage />}
                        />
                        <Route
                          path="/goals/kpi/master-data/operational-objectives/:id"
                          element={<OperationalObjectiveDetailPage />}
                        />
                        <Route
                          path="/goals/kpi/master-data/processes/:id"
                          element={<ProcessDetailPage />}
                        />
                      </Route>

                      <Route
                        element={
                          <PermissionRoute
                            requiredPermissions={[PERMISSIONS.PERF_VIEW]}
                          />
                        }
                      >
                        <Route
                          path="/goals/kpi/performance"
                          element={<KpiPerformancePage />}
                        />
                        <Route
                          path="/goals/kpi/performance/:id"
                          element={<KpiPerformanceDetailPage />}
                        />
                        <Route
                          path="/goals/kpi/approvals"
                          element={<KpiApprovalsPage />}
                        />
                      </Route>

                      <Route
                        element={
                          <PermissionRoute
                            requiredPermissions={[PERMISSIONS.TARGETS_VIEW]}
                          />
                        }
                      >
                        <Route
                          path="/goals/kpi/targets"
                          element={<KpiTargetsPage />}
                        />
                      </Route>

                      <Route
                        element={
                          <PermissionRoute
                            requiredPermissions={[PERMISSIONS.TARGETS_SET]}
                          />
                        }
                      >
                        {KPI_BULK_IMPORT_ENABLED && (
                          <Route
                            path="/goals/kpi/targets/import"
                            element={<KpiTargetsImportPage />}
                          />
                        )}
                      </Route>

                      <Route
                        element={
                          <PermissionRoute
                            requiredPermissions={[PERMISSIONS.BENCHMARK_MANAGE]}
                          />
                        }
                      >
                        <Route
                          path="/goals/kpi/benchmarks"
                          element={<KpiBenchmarkPage />}
                        />
                      </Route>

                      <Route
                        element={
                          <PermissionRoute
                            requiredPermissions={[PERMISSIONS.SEGMENT_MANAGE]}
                          />
                        }
                      >
                        <Route
                          path="/goals/kpi/segmentation"
                          element={<KpiSegmentationPage />}
                        />
                      </Route>
                    </Route>
                  </Route>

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
                          <PermissionRoute
                            requiredPermissions={[PERMISSIONS.EO_VIEW]}
                          />
                        }
                      >
                        <Route
                          path="/eo"
                          element={<Navigate to="/eo/records" replace />}
                        />
                        <Route
                          path="/eo/my-assigned"
                          element={<EoRecordsPage />}
                        />
                        <Route path="/eo/records" element={<EoRecordsPage />} />
                        <Route
                          path="/eo/executive-tracker"
                          element={<EoExecutiveTrackerPage />}
                        />
                        <Route
                          path="/eo/:typeKey"
                          element={<EoRecordsPage />}
                        />
                        <Route
                          path="/eo/:typeKey/new"
                          element={<EoRecordCreatePage />}
                        />
                        <Route
                          path="/eo/:typeKey/:id"
                          element={<EoRecordDetailPage />}
                        />
                        <Route
                          path="/eo/:typeKey/:id/edit"
                          element={<EoRecordEditPage />}
                        />
                      </Route>
                    </Route>
                  </Route>

                  {/* Redirect root to dashboard or login */}
                  <Route
                    path="/"
                    element={<Navigate to="/dashboard" replace />}
                  />

                  {/* 404 redirect */}
                  <Route
                    path="*"
                    element={<Navigate to="/dashboard" replace />}
                  />
                  <Route element={<CitizenAuthLayout />}>
                    <Route
                      path="/ivr/incident/sms-link/:id"
                      element={<CitizenVerifyPage />}
                    />
                    <Route
                      path="/ivr/incident/report/:id"
                      element={<CitizenReportVerifyPage />}
                    />
                  </Route>
                  <Route element={<CitizenLayout />}>
                    <Route
                      path="/ivr/incident/:id/update"
                      element={<CitizenIncidentUpdatePage />}
                    />
                  </Route>
                </Routes>
                <IncidentLister />
              </Suspense>
            </ErrorBoundary>
          </UserBootstrap>
        </BrowserRouter>
      </SettingsProvider>
    </QueryClientProvider>
  );
}

export default App;
