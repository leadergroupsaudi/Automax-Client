export const isZkffClient =
  window.APP_CONFIG?.CLIENT === "ZKFF" ||
  import.meta.env.VITE_CLIENT === "ZKFF";
