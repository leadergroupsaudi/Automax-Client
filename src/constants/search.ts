/**
 * Shared standard for every search box in the app (FE-06 / CS-02).
 *
 * Use these with the `useDebounce` hook rather than hand-rolled `setTimeout`
 * logic, so that search boxes behave the same way everywhere:
 *
 *   const [search, setSearch] = useState("");
 *   const debouncedSearch = useDebounce(search, SEARCH_DEBOUNCE_MS);
 *   const searchFilter = searchTermFor(debouncedSearch);
 *
 * Then put `searchFilter` — never the raw input value — in the react-query
 * `queryKey` and pass it to the request.
 */

/** Wait this long after the last key press before searching. */
export const SEARCH_DEBOUNCE_MS = 300;

/** Search only once the term reaches this many characters. */
export const SEARCH_MIN_CHARS = 2;

/**
 * Whether a (debounced) term should be sent to the server.
 *
 * An empty box is searchable: clearing the input must restore the default,
 * unfiltered list rather than freezing the last set of results. Only a
 * non-empty term that is still shorter than the minimum is held back.
 */
export function isSearchable(term: string): boolean {
  const trimmed = term.trim();
  return trimmed.length === 0 || trimmed.length >= SEARCH_MIN_CHARS;
}

/**
 * The term to send for a (debounced) input value: the trimmed term once it is
 * long enough, otherwise an empty string (the default, unfiltered list).
 */
export function searchTermFor(term: string): string {
  const trimmed = term.trim();
  return trimmed.length >= SEARCH_MIN_CHARS ? trimmed : "";
}

/**
 * Geocoding (place lookup) searches hit a rate-limited third party — Nominatim
 * allows roughly one request a second — so they wait longer and need a longer
 * term than an in-house search. Keep these stricter values for map pickers.
 */
export const GEOCODE_DEBOUNCE_MS = 500;

/** Minimum characters before a geocoding lookup. */
export const GEOCODE_MIN_CHARS = 3;
