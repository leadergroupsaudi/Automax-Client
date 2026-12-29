import { useParams } from "react-router-dom";
import { lazyWithRetry as lazy } from "../utils/lazyWithRetry";
import { isNazahaClient } from "../utils/nazaha";

const NazahaIncidentDraftPage = lazy(() =>
  import("../pages/admin/NazahaIncidentForm").then((m) => ({
    default: m.NazahaIncidentDraftPage,
  })),
);
const IncidentCreatePage = lazy(() =>
  import("../pages/admin/IncidentCreatePage").then((m) => ({
    default: m.IncidentCreatePage,
  })),
);

// Keyed by draft id so switching drafts remounts a clean form.
export function IncidentDraftRoute() {
  const { draftId } = useParams();
  return isNazahaClient ? (
    <NazahaIncidentDraftPage key={draftId} />
  ) : (
    <IncidentCreatePage key={draftId} />
  );
}
