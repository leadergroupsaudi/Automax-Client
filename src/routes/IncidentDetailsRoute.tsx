import { Navigate, useLocation, useParams } from "react-router-dom";
import { lazyWithRetry as lazy } from "../utils/lazyWithRetry";
import { isEPM940Client } from "./clientFlags";

const IncidentDetailPage = lazy(() =>
  import("../pages/admin/IncidentDetailPage").then((m) => ({
    default: m.IncidentDetailPage,
  })),
);

export function IncidentDetailsRoute() {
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
