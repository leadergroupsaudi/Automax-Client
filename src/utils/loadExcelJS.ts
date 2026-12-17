// Loads ExcelJS on demand so the library stays out of the page bundles and
// is fetched only when the user exports or imports a spreadsheet.
// The ESM build exposes the API on `default`; some builds put it on the
// namespace itself, so accept both.
type ExcelJSModule = typeof import("exceljs");

let excelPromise: Promise<ExcelJSModule> | null = null;

export function loadExcelJS(): Promise<ExcelJSModule> {
  if (!excelPromise) {
    excelPromise = import("exceljs")
      .then((ns) => {
        const mod = ns as unknown as ExcelJSModule & {
          default?: ExcelJSModule;
        };
        return mod.default ?? mod;
      })
      .catch((err) => {
        // Allow a retry after a failed chunk fetch.
        excelPromise = null;
        throw err;
      });
  }
  return excelPromise;
}
