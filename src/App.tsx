import { Suspense } from "react";
import { BrowserRouter, Routes } from "react-router-dom";
import { ErrorBoundary } from "./components/common/ErrorBoundary";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { GlobalLoadingBar } from "./components/common/GlobalLoadingBar";
import { Toaster } from "sonner";
import { Loader2 } from "lucide-react";
import { SettingsProvider } from "./contexts/SettingsContext";
import { UserBootstrap } from "./components/common/UserBootstrap";
import IncidentLister from "./components/incidents/IncidentLister";

// Route definitions live in src/routes, one file per module, and are composed
// into the single <Routes> tree below.
import {
  adminRoutes,
  authRoutes,
  callCentreRoutes,
  citizenRoutes,
  complaintRoutes,
  dashboardRoutes,
  dispatcherRoutes,
  eoRoutes,
  goalRoutes,
  incidentRoutes,
  queryRoutes,
  reportRoutes,
  requestRoutes,
  rootRoutes,
  workflowRoutes,
} from "./routes";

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
                  {authRoutes(enableSignup)}
                  {dashboardRoutes}
                  {adminRoutes}
                  {workflowRoutes}
                  {dispatcherRoutes}
                  {incidentRoutes}
                  {requestRoutes}
                  {complaintRoutes}
                  {queryRoutes}
                  {reportRoutes}
                  {callCentreRoutes}
                  {goalRoutes}
                  {eoRoutes}
                  {citizenRoutes}
                  {rootRoutes}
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
