import { Navigate, Route } from "react-router-dom";

/** Root redirect & 404 routes. */
export const rootRoutes = (
  <>
    {/* Redirect root to dashboard or login */}
    <Route path="/" element={<Navigate to="/dashboard" replace />} />

    {/* 404 redirect */}
    <Route path="*" element={<Navigate to="/dashboard" replace />} />
  </>
);
