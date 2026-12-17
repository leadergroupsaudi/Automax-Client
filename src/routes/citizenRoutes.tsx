import { Route } from "react-router-dom";
import { CitizenAuthLayout } from "../components/layout/CitizenAuthLayout";
import { CitizenLayout } from "../components/layout/CitizenLayout";
import { CitizenIncidentUpdatePage } from "../pages/CitizenIncidentUpdatePage";
import { CitizenReportVerifyPage } from "../pages/CitizenReportVerifyPage";
import { CitizenVerifyPage } from "../pages/CitizenverifyPage";

/** Citizen (IVR)  routes. */
export const citizenRoutes = (
  <>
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
  </>
);
