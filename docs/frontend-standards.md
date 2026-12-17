# Frontend Engineering Standards

Conventions that apply across the client. Each has a short code so it can be
cited in review comments and in code (for example `CS-02`).

## CS-02 — Debounce every search input

**Rule.** A search box that queries the backend must debounce its input with
the shared [`useDebounce`](../src/hooks/useDebounce.ts) hook and the constants
in [`src/constants/search.ts`](../src/constants/search.ts). Never hand-roll
`setTimeout` debounce logic in a component.

### The standard

| Setting                                    | Value  | Constant              |
| ------------------------------------------ | ------ | --------------------- |
| Delay after the last key press             | 300 ms | `SEARCH_DEBOUNCE_MS`  |
| Minimum characters before searching        | 2      | `SEARCH_MIN_CHARS`    |
| Geocoding delay (rate-limited third party) | 500 ms | `GEOCODE_DEBOUNCE_MS` |
| Geocoding minimum characters               | 3      | `GEOCODE_MIN_CHARS`   |

Clearing the box searches again immediately with an empty term, so the default
unfiltered list comes back rather than the last results staying frozen on
screen. That is why `isSearchable` treats an empty term as searchable and only
holds back a non-empty term that is still too short.

### The pattern

```tsx
const [search, setSearch] = useState("");
const debouncedSearch = useDebounce(search, SEARCH_DEBOUNCE_MS);
const searchFilter = searchTermFor(debouncedSearch);

const { data } = useQuery({
  queryKey: ["admin", "users", page, searchFilter],
  queryFn: () => userApi.list(page, limit, searchFilter),
});
```

Bind the input to the raw `search` state so typing stays responsive, and put
only `searchFilter` in the `queryKey` and the request. Keeping the filter in
the key is what makes react-query discard superseded responses: an older reply
belongs to a different key and can never overwrite a newer one.

### Out-of-order responses outside react-query

When a search calls the API directly in an effect instead of through
react-query, guard it with a stale flag so a slow earlier response cannot
overwrite a newer one:

```tsx
useEffect(() => {
  if (searchTerm.length < SEARCH_MIN_CHARS) return;

  let stale = false;
  userApi.list(1, 20, searchTerm).then((response) => {
    if (stale) return;
    setSearchResults(response.data ?? []);
  });

  return () => {
    stale = true;
  };
}, [searchTerm]);
```

### What this rule does not cover

- **Client-side filtering.** Components that filter an in-memory list they
  already hold — such as `MultiSelect` and `SelectInput` — must not debounce.
  There is no request to spare, and a delay would only make them feel sluggish.
- **Mention autocomplete.** `@`-mention popups debounce at
  `SEARCH_DEBOUNCE_MS` but apply no minimum length, because they have to answer
  from the first character.
- **Exact-value lookups.** Fields that look up one record by a full identifier,
  such as a phone or report number, are validated and debounced on their own
  terms rather than by this rule.
