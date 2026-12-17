/* global __dirname */
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

const pkg = (names: string) =>
  new RegExp(`[\\\\/]node_modules[\\\\/](${names})[\\\\/]`);

// Chunk name -> package(s). Keep entries to libraries only reached from
// lazy routes or dynamic imports, or they become part of the initial load.
const VENDOR_CHUNKS: Array<[string, RegExp]> = [
  // Core modules shared by the app shell and the libraries below. Without this
  // entry Rollup hoists them into e.g. vendor-leaflet, and the entry then
  // preloads those heavy chunks on every visit.
  [
    "vendor-react",
    pkg("react|react-dom|scheduler|use-sync-external-store|clsx"),
  ],
  ["vendor-recharts", pkg("recharts")],
  ["vendor-fabric", pkg("fabric")],
  ["vendor-exceljs", pkg("exceljs")],
  ["vendor-html2pdf", pkg("html2pdf\\.js|jspdf|html2canvas")],
  ["vendor-xyflow", pkg("@xyflow[\\\\/]react|@xyflow[\\\\/]system")],
  [
    "vendor-leaflet",
    pkg("leaflet|leaflet\\.markercluster|react-leaflet|@react-leaflet"),
  ],
  [
    "vendor-google-maps",
    pkg("@vis\\.gl[\\\\/]react-google-maps|@googlemaps[\\\\/][^\\\\/]+"),
  ],
  ["vendor-jssip", pkg("jssip|sdp-transform")],
];

// https://vite.dev/config/
export default defineConfig(() => {
  return {
    // In production, replaced at container start by docker-entrypoint.sh
    base: process.env.VITE_BASE_PATH || "/",
    plugins: [react()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    define: {
      global: {},
    },
    build: {
      rollupOptions: {
        output: {
          // Heavy libraries get their own long-lived chunks so app changes
          // do not invalidate them, and pages that need them share one copy.
          manualChunks(id) {
            // Rollup's CommonJS interop helper, used by react-dom and others.
            if (id.includes("commonjsHelpers")) return "vendor-react";
            if (!id.includes("node_modules")) return undefined;
            for (const [chunk, pattern] of VENDOR_CHUNKS) {
              if (pattern.test(id)) return chunk;
            }
            return undefined;
          },
        },
      },
    },
  };
});
