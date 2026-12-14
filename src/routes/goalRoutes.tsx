import { Route } from "react-router-dom";
import { lazyWithRetry as lazy } from "../utils/lazyWithRetry";
import {
  AdminProtectedRoute,
  GoalLayout,
  PermissionRoute,
} from "../components/layout";
import { PERMISSIONS } from "../constants/permissions";

// Lazy pages are imported from their own files (NOT the barrel) so Rollup can
// emit a per-page chunk.
const AwardCriterionDetailPage = lazy(() =>
  import("../pages/admin/kpi/AwardCriterionDetailPage").then((m) => ({
    default: m.AwardCriterionDetailPage,
  })),
);
const AwardSubCriterionDetailPage = lazy(() =>
  import("../pages/admin/kpi/AwardSubCriterionDetailPage").then((m) => ({
    default: m.AwardSubCriterionDetailPage,
  })),
);
const DocumentsPage = lazy(() =>
  import("../pages/admin/DocumentsPage").then((m) => ({
    default: m.DocumentsPage,
  })),
);
const GoalAnalyticsPage = lazy(
  () => import("../pages/admin/GoalAnalyticsPage"),
);
const GoalApprovalsPage = lazy(
  () => import("../pages/admin/GoalApprovalsPage"),
);
const GoalCreatePage = lazy(() =>
  import("../pages/admin/GoalCreatePage").then((m) => ({
    default: m.GoalCreatePage,
  })),
);
const GoalDetailPage = lazy(() => import("../pages/admin/GoalDetailPage"));
const GoalEditPage = lazy(() =>
  import("../pages/admin/GoalEditPage").then((m) => ({
    default: m.GoalEditPage,
  })),
);
const GoalTemplatesPage = lazy(() =>
  import("../pages/admin/GoalTemplatesPage").then((m) => ({
    default: m.GoalTemplatesPage,
  })),
);
const GoalsPage = lazy(() =>
  import("../pages/admin/GoalsPage").then((m) => ({ default: m.GoalsPage })),
);
const KpiApprovalsPage = lazy(() =>
  import("../pages/admin/kpi/KpiApprovalsPage").then((m) => ({
    default: m.KpiApprovalsPage,
  })),
);
const KpiBenchmarkPage = lazy(() =>
  import("../pages/admin/kpi/KpiBenchmarkPage").then((m) => ({
    default: m.KpiBenchmarkPage,
  })),
);
const KpiCardPage = lazy(() =>
  import("../pages/admin/kpi/KpiCardPage").then((m) => ({
    default: m.KpiCardPage,
  })),
);
const KpiDashboardPage = lazy(() =>
  import("../pages/admin/kpi/KpiDashboardPage").then((m) => ({
    default: m.KpiDashboardPage,
  })),
);
const KpiDictionaryDetailPage = lazy(() =>
  import("../pages/admin/kpi/KpiDictionaryDetailPage").then((m) => ({
    default: m.KpiDictionaryDetailPage,
  })),
);
const KpiDictionaryFormAwardPage = lazy(() =>
  import("../pages/admin/kpi/KpiDictionaryFormAwardPage").then((m) => ({
    default: m.KpiDictionaryFormAwardPage,
  })),
);
const KpiDictionaryFormOperationalPage = lazy(() =>
  import("../pages/admin/kpi/KpiDictionaryFormOperationalPage").then((m) => ({
    default: m.KpiDictionaryFormOperationalPage,
  })),
);
const KpiDictionaryFormPage = lazy(() =>
  import("../pages/admin/kpi/KpiDictionaryFormPage").then((m) => ({
    default: m.KpiDictionaryFormPage,
  })),
);
const KpiDictionaryPage = lazy(() =>
  import("../pages/admin/kpi/KpiDictionaryPage").then((m) => ({
    default: m.KpiDictionaryPage,
  })),
);
const KpiEntriesPage = lazy(() =>
  import("../pages/admin/kpi/KpiEntriesPage").then((m) => ({
    default: m.KpiEntriesPage,
  })),
);
const KpiMasterDataImportPage = lazy(() =>
  import("../pages/admin/kpi/KpiMasterDataImportPage").then((m) => ({
    default: m.KpiMasterDataImportPage,
  })),
);
const KpiMasterDataPage = lazy(() =>
  import("../pages/admin/kpi/KpiMasterDataPage").then((m) => ({
    default: m.KpiMasterDataPage,
  })),
);
const KpiPerformanceBandsPage = lazy(() =>
  import("../pages/admin/kpi/KpiPerformanceBandsPage").then((m) => ({
    default: m.KpiPerformanceBandsPage,
  })),
);
const KpiPerformanceDetailPage = lazy(() =>
  import("../pages/admin/kpi/KpiPerformanceDetailPage").then((m) => ({
    default: m.KpiPerformanceDetailPage,
  })),
);
const KpiPerformancePage = lazy(() =>
  import("../pages/admin/kpi/KpiPerformancePage").then((m) => ({
    default: m.KpiPerformancePage,
  })),
);
const KpiReportPage = lazy(() =>
  import("../pages/admin/kpi/KpiReportPage").then((m) => ({
    default: m.KpiReportPage,
  })),
);
const KpiSegmentationPage = lazy(() =>
  import("../pages/admin/kpi/KpiSegmentationPage").then((m) => ({
    default: m.KpiSegmentationPage,
  })),
);
const KpiSingleDashboardPage = lazy(() =>
  import("../pages/admin/kpi/KpiSingleDashboardPage").then((m) => ({
    default: m.KpiSingleDashboardPage,
  })),
);
const KpiTargetsPage = lazy(() =>
  import("../pages/admin/kpi/KpiTargetsPage").then((m) => ({
    default: m.KpiTargetsPage,
  })),
);
const MetricImportBatchDetailPage = lazy(
  () => import("../pages/admin/MetricImportBatchDetailPage"),
);
const MetricImportBatchesPage = lazy(
  () => import("../pages/admin/MetricImportBatchesPage"),
);
const MyReviewPage = lazy(() =>
  import("../pages/admin/MyReviewPage").then((m) => ({
    default: m.MyReviewPage,
  })),
);
const OKRAlignmentPage = lazy(() => import("../pages/admin/OKRAlignmentPage"));
const OperationalObjectiveDetailPage = lazy(() =>
  import("../pages/admin/kpi/OperationalObjectiveDetailPage").then((m) => ({
    default: m.OperationalObjectiveDetailPage,
  })),
);
const ProcessDetailPage = lazy(() =>
  import("../pages/admin/kpi/ProcessDetailPage").then((m) => ({
    default: m.ProcessDetailPage,
  })),
);
const ReviewAssignmentPage = lazy(() =>
  import("../pages/admin/ReviewAssignmentPage").then((m) => ({
    default: m.ReviewAssignmentPage,
  })),
);
const ReviewCycleDetailPage = lazy(() =>
  import("../pages/admin/ReviewCycleDetailPage").then((m) => ({
    default: m.ReviewCycleDetailPage,
  })),
);
const ReviewCyclesPage = lazy(() =>
  import("../pages/admin/ReviewCyclesPage").then((m) => ({
    default: m.ReviewCyclesPage,
  })),
);

/** Goal Management routes. */
export const goalRoutes = (
  <>
    {/* Goal Management routes - dedicated layout */}
    <Route element={<AdminProtectedRoute />}>
      <Route element={<GoalLayout />}>
        <Route
          element={
            <PermissionRoute requiredPermissions={[PERMISSIONS.GOALS_VIEW]} />
          }
        >
          <Route path="/goals" element={<GoalsPage />} />
          <Route path="/goals/mine" element={<GoalsPage />} />
          <Route path="/goals/analytics" element={<GoalAnalyticsPage />} />
          <Route path="/goals/okr-alignment" element={<OKRAlignmentPage />} />
          <Route path="/goals/new" element={<GoalCreatePage />} />
          <Route path="/goals/templates" element={<GoalTemplatesPage />} />
          <Route path="/goals/approvals" element={<GoalApprovalsPage />} />
          <Route path="/goals/documents" element={<DocumentsPage />} />
          <Route
            path="/goals/metric-batches"
            element={<MetricImportBatchesPage />}
          />
          <Route
            path="/goals/metric-batches/:id"
            element={<MetricImportBatchDetailPage />}
          />
          <Route path="/goals/reviews" element={<ReviewCyclesPage />} />
          <Route path="/goals/reviews/my-reviews" element={<MyReviewPage />} />
          <Route
            path="/goals/reviews/assignments/:id"
            element={<ReviewAssignmentPage />}
          />
          <Route
            path="/goals/reviews/:id"
            element={<ReviewCycleDetailPage />}
          />
          <Route path="/goals/:id" element={<GoalDetailPage />} />
          <Route path="/goals/:id/edit" element={<GoalEditPage />} />
        </Route>

        {/* KPI routes — gated per the actual backend permission each
            page's underlying list endpoint requires, not one blanket
            Goals permission. Write actions are gated inside each page. */}
        <Route
          element={
            <PermissionRoute requiredPermissions={[PERMISSIONS.KPI_VIEW]} />
          }
        >
          <Route path="/goals/kpi" element={<KpiDashboardPage />} />
          <Route path="/goals/kpi/dictionary" element={<KpiDictionaryPage />} />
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
          <Route path="/goals/kpi/report" element={<KpiReportPage />} />
          <Route
            path="/goals/kpi/performance-bands"
            element={<KpiPerformanceBandsPage />}
          />
          <Route path="/goals/kpi/entries" element={<KpiEntriesPage />} />
        </Route>

        <Route
          element={
            <PermissionRoute requiredPermissions={[PERMISSIONS.KPI_CREATE]} />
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
          {/* KPI Dictionary and Metrics import routes hidden for now — bulk import is not working as expected.
          <Route
            path="/goals/kpi/dictionary/import"
            element={<KpiDictionaryImportPage />}
          />
          <Route
            path="/goals/kpi/metrics/import"
            element={<KpiMetricsImportPage />}
          />
          */}
        </Route>

        <Route
          element={
            <PermissionRoute requiredPermissions={[PERMISSIONS.KPI_UPDATE]} />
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
            <PermissionRoute requiredPermissions={[PERMISSIONS.GOALS_MANAGE]} />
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
            <PermissionRoute requiredPermissions={[PERMISSIONS.PERF_VIEW]} />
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
          <Route path="/goals/kpi/approvals" element={<KpiApprovalsPage />} />
        </Route>

        <Route
          element={
            <PermissionRoute requiredPermissions={[PERMISSIONS.TARGETS_VIEW]} />
          }
        >
          <Route path="/goals/kpi/targets" element={<KpiTargetsPage />} />
        </Route>

        {/* Targets import route hidden for now — bulk import is not working as expected.
        <Route
          element={
            <PermissionRoute
              requiredPermissions={[PERMISSIONS.TARGETS_SET]}
            />
          }
        >
          <Route
            path="/goals/kpi/targets/import"
            element={<KpiTargetsImportPage />}
          />
        </Route>
        */}

        <Route
          element={
            <PermissionRoute
              requiredPermissions={[PERMISSIONS.BENCHMARK_MANAGE]}
            />
          }
        >
          <Route path="/goals/kpi/benchmarks" element={<KpiBenchmarkPage />} />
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
  </>
);
