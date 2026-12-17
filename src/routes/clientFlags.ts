// Client-gated experiences: the EPM940 client renders the new split-view
// incidents page, every other client keeps the legacy pages.
export const isEPM940Client =
  window.APP_CONFIG?.CLIENT === "EPM940" ||
  import.meta.env.VITE_CLIENT === "EPM940";
