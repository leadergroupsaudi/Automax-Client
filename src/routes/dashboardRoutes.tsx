import { Route } from "react-router-dom";
import { MainLayout, ProtectedRoute } from "../components/layout";
import { DashboardPage } from "../pages/DashboardPage";
import { ProfilePage } from "../pages/ProfilePage";
import { SettingsPage } from "../pages/SettingsPage";

/** Dashboard & user settings routes. */
export const dashboardRoutes = (
  <>
    {/* Protected routes */}
    <Route element={<MainLayout />}>
      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>
    </Route>
  </>
);
