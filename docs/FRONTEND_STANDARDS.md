# Frontend Coding Standards

> **Status:** Draft for team review (day 3) · **Owner:** FE-1 · **Applies to:** `Automax-Client` (EO-Client)

One set of rules for how frontend code is written here, so that code review is
about logic and not style.

## How to use this document

- Every rule has an ID such as **R6.2** (section 6, rule 2). In a review,
  cite the ID: _"R3.1: this component is 600 lines, please split it."_ If you
  can't point to a rule, the comment is a suggestion, not a blocking request.
- **New code** must follow every rule. **Existing code** that breaks a rule is
  _legacy_: you don't have to fix it in an unrelated PR, but code you add or
  rewrite must follow the rules, and you must not copy a legacy pattern into
  new code.
- Where a tool enforces a rule (Prettier, ESLint, `tsc`), the tool wins. Don't
  argue in review about anything the formatter or linter decides.
- To change a rule, open a PR against this file. Don't change it by
  example in a feature PR.

## Contents

1. [Folders](#1-folders)
2. [Naming](#2-naming)
3. [Components](#3-components)
4. [Styling](#4-styling)
5. [State](#5-state)
6. [Data fetching](#6-data-fetching)
7. [Forms and validation](#7-forms-and-validation)
8. [Types](#8-types)
9. [Internationalisation (i18n)](#9-internationalisation-i18n)
10. [Tests](#10-tests)
11. [Pull requests and code review](#11-pull-requests-and-code-review)
12. [Appendix A: legacy folders and migration](#appendix-a-legacy-folders-and-migration)
13. [Appendix B: what the tools enforce](#appendix-b-what-the-tools-enforce)

---

## 1. Folders

A **module** is a business domain: `eo`, `incidents`, `goals`, `kpi`,
`dispatcher`, `admin` and so on. A module has a subfolder of the same name
under `pages/` and `components/`, and its files in `api/`, `hooks/`, `types/`
and `lib/` start with the module name.

```
src/
├── api/              HTTP layer: the only place that calls the backend
│   ├── client.ts     the shared axios instance (auth, base URL, interceptors)
│   └── eoRecords.ts  one file per backend resource
├── pages/            route components only, one folder per module
│   └── eo/EoRecordsPage.tsx
├── components/       feature components, one folder per module
│   ├── eo/           used only by the eo module
│   ├── layout/       app shell (sidebar, header)
│   └── common/       app-specific pieces shared by 2+ modules
├── ui/               shadcn/ui primitives (generated, see R4.1)
├── hooks/            React hooks: server-state hooks + generic hooks
├── stores/           Zustand stores (shared client state)
├── types/            shared TypeScript types, one file per domain
├── lib/              domain logic as pure functions (no React, no HTTP)
│   ├── validation/   shared Zod schemas (see section 7)
│   └── services/     long-lived non-HTTP connections (WebSocket, SIP)
├── utils/            small generic helpers with no domain knowledge
├── constants/        app-wide constants (permissions, formats)
├── contexts/         React context providers (rare, see R5.5)
├── i18n/             i18next setup and locales/en.json, locales/ar.json
└── styles/           global CSS only (see R4.4)
```

**R1.1: Every file has one home, decided by what it is.**

| It is…                                            | It goes in               |
| ------------------------------------------------- | ------------------------ |
| A component rendered by a route                   | `pages/<module>/`        |
| A component used by one module                    | `components/<module>/`   |
| A component used by two or more modules           | `components/common/`     |
| A generic UI primitive (button, dialog, input)    | `ui/` via the shadcn CLI |
| A function that calls the backend                 | `api/<resource>.ts`      |
| A hook wrapping React Query for a resource        | `hooks/use<Resource>.ts` |
| A Zustand store                                   | `stores/<name>Store.ts`  |
| A type used by more than one file                 | `types/<domain>.ts`      |
| Pure domain logic (mapping, rules, formatting)    | `lib/<module><Topic>.ts` |
| A generic helper (debounce maths, dates, strings) | `utils/<topic>.ts`       |

**R1.2: Pages are thin.** A page reads route params, calls hooks and lays
out components. Business logic, tables and forms live in `components/<module>/`.

**R1.3: Promote, don't reach across.** If `components/incidents/` needs
something from `components/eo/`, move it to `components/common/` first. A
module never imports another module's private components.

**R1.4: Import through the `@/` alias,** not through long relative paths.

```ts
// ✅ Good
import { eoRecordApi } from "@/api/eoRecords";
import { Button } from "@/ui/button";

// ❌ Bad
import { eoRecordApi } from "../../../api/eoRecords";
```

Relative imports are fine inside the same folder (`./EoStateBadge`).

**R1.5: No new top-level folders under `src/`** without a PR to this document.

---

## 2. Naming

**R2.1: Use these naming conventions.**

| What                       | Convention                        | Example                                |
| -------------------------- | --------------------------------- | -------------------------------------- |
| Component file             | `PascalCase.tsx`                  | `EoRecordForm.tsx`                     |
| Page file                  | `PascalCase` + `Page.tsx`         | `EoRecordDetailPage.tsx`               |
| shadcn file in `ui/`       | `kebab-case.tsx` (CLI default)    | `date-range-picker.tsx`                |
| Hook file                  | `use` + `PascalCase.ts`           | `useEoRecords.ts`                      |
| Store file                 | `camelCase` + `Store.ts`          | `incidentFilterStore.ts`               |
| Any other `.ts` file       | `camelCase.ts`                    | `eoFriendlyErrors.ts`, `apiError.ts`   |
| Test file                  | same name + `.test.ts(x)`         | `eoProgress.test.ts`                   |
| Folder                     | `camelCase`, module folders lower | `components/eo/`, `lib/validation/`    |
| Component                  | `PascalCase`, matches file name   | `export function EoStateBadge`         |
| Hook                       | `useCamelCase`                    | `useEoRecord(id)`                      |
| Variable, function         | `camelCase`, verb for functions   | `recordCount`, `buildEoFilterParams()` |
| Boolean                    | `is` / `has` / `can` / `should`   | `isLoading`, `canTransition`           |
| Event handler prop         | `on` + Event                      | `onSubmit`, `onRecordSelect`           |
| Event handler function     | `handle` + Event                  | `handleSubmit`, `handleRecordSelect`   |
| Module-level constant      | `UPPER_SNAKE_CASE`                | `MAX_UPLOAD_MB`, `NAME_REGEX`          |
| Type, interface, enum-like | `PascalCase`, no `I`/`T` prefix   | `EoRecord`, `EoRecordFilter`           |
| Props type                 | component name + `Props`          | `EoStateBadgeProps`                    |
| Query key factory          | `<resource>Keys`                  | `eoKeys`                               |
| API object                 | `<resource>Api`                   | `eoRecordApi`                          |
| i18n key                   | see R9.3                          | `eo.recordForm.submit`                 |

**R2.2: Names say what a thing is, not how it's built.** No `data`, `temp`,
`obj`, `handleClick2`, `NewComponent`.

```ts
// ✅ Good
const overdueRecords = records.filter(isOverdue);

// ❌ Bad
const data2 = records.filter((r) => r.d < now);
```

**R2.3: Module prefix on module files.** Files under `components/eo/`, and
eo files in `api/`, `hooks/`, `lib/`, start with `Eo` / `eo` / `useEo`, so a
file name is unique across the repo and search finds it.

**R2.4: API field names stay as the backend sends them** (`snake_case`, e.g.
`record_type_id`). Don't rename them in types. Local variables are still
`camelCase`.

---

## 3. Components

**R3.1: Size limit.** A component file should stay under **250 lines**. Over
**400 lines** is a blocking review comment unless the PR says why.

**R3.2: One exported component per file.** Small private helpers used only
by that component may live in the same file below it. If a helper is
exported or reused, it gets its own file.

```tsx
// ✅ Good: EoStateBadge.tsx
export function EoStateBadge({ state }: EoStateBadgeProps) { … }

// ❌ Bad: EoWidgets.tsx
export function EoStateBadge() { … }
export function EoPriorityBadge() { … }
export function EoOwnerChip() { … }
```

**R3.3: Function components with typed props.** Declare a `Props` type
above the component and destructure in the signature. No `React.FC`, no class
components, no untyped props.

```tsx
// ✅ Good
type EoStateBadgeProps = {
  state: EoWorkflowState;
  size?: "sm" | "md";
};

export function EoStateBadge({ state, size = "md" }: EoStateBadgeProps) {
  …
}

// ❌ Bad
export const EoStateBadge: React.FC<any> = (props) => { … };
```

**R3.4: Named exports.** Use `export function X`, not `export default`. The
exception is a page loaded with `React.lazy`, which may also have a default
export.

**R3.5: Split a component when any of these is true:**

- it goes past the size limit in R3.1;
- it has a section you'd describe with its own name ("the filters bar",
  "the history tab");
- it holds state that only one part of its JSX uses;
- a piece of it is (or is about to be) needed somewhere else;
- its JSX nests conditionals more than two levels deep.

Move the logic out first (into a hook or a `lib/` function), then the
markup.

```tsx
// ✅ Good: the page composes named pieces
export function EoRecordDetailPage() {
  const { id } = useParams();
  const record = useEoRecord(id!);
  …
  return (
    <>
      <EoRecordHeader record={record.data} />
      <EoRecordFacts record={record.data} />
      <EoRecordHistory recordId={id!} />
    </>
  );
}

// ❌ Bad: one 900-line component that fetches, filters,
// validates and renders every tab inline
```

**R3.6: No logic in JSX.** Compute values above the `return`, or in a
`lib/` function. One ternary or `&&` in JSX is fine; nested ternaries are not.

```tsx
// ✅ Good
const statusLabel = getStatusLabel(record, t);
return <span>{statusLabel}</span>;

// ❌ Bad
return <span>{a ? (b ? t("x") : c ? t("y") : t("z")) : "-"}</span>;
```

**R3.7: Lists have stable keys** from the data (`record.id`), never the
array index unless the list never reorders.

---

## 4. Styling

**R4.1: One UI kit: shadcn/ui in `src/ui/`.** Add primitives with the
shadcn CLI (`npx shadcn@latest add <component>`), which uses
`components.json`. Don't install another component library, and don't
build a primitive by hand when shadcn has one.

**R4.2: Tailwind for all styling.** Merge classes with `cn()` from
`@/lib/utils`. Define variants with `cva` (as the shadcn components do),
not by joining strings.

```tsx
// ✅ Good
<Button variant="outline" className={cn("w-full", isActive && "border-primary")} />

// ❌ Bad
<button style={{ width: "100%", border: isActive ? "1px solid #2563eb" : undefined }} />
```

**R4.3: No inline `style` and no hard-coded colours.** Use theme tokens
(`bg-primary`, `text-muted-foreground`), not hex values or `bg-[#123456]`.
The one exception is a value computed at runtime that Tailwind can't express
(a progress bar width, a map marker position). Pass it with `style` and
add a one-line comment.

```tsx
// ✅ Allowed exception
{
  /* width comes from live progress, not a design value */
}
<div className="h-2 bg-primary" style={{ width: `${percent}%` }} />;
```

**R4.4: No one-off CSS files.** No `*.css` or CSS modules next to
components. Global CSS (theme variables, third-party overrides such as
Leaflet) goes in `src/index.css` or `src/styles/`.

**R4.5: Support RTL.** The app ships in Arabic, so use logical utilities:
`ms-*`/`me-*`, `ps-*`/`pe-*`, `start-*`/`end-*`, `text-start`/`text-end`. Don't
use `ml-*`, `mr-*`, `pl-*`, `pr-*`, `left-*`, `right-*`, `text-left`,
`text-right` unless the layout must not mirror. Directional icons (arrows,
chevrons) get `rtl:rotate-180`.

```tsx
// ✅ Good
<ChevronRight className="me-2 rtl:rotate-180" />

// ❌ Bad
<ChevronRight className="mr-2" />
```

**R4.6: One icon set: `lucide-react`.** `@heroicons/react` is legacy; don't
add new uses.

---

## 5. State

**R5.1: Pick the state's home with this table.**

| The state is…                                                                               | Use                                     |
| ------------------------------------------------------------------------------------------- | --------------------------------------- |
| Data from the backend                                                                       | **React Query** (`hooks/use<Resource>`) |
| Something a user would expect in a link (filters, tab, page no.)                            | **URL search params**                   |
| Used by one component or a parent and its children                                          | **`useState` / `useReducer`**           |
| Form input                                                                                  | **React Hook Form** (section 7)         |
| Client-only, needed by unrelated parts of the app (auth session, softphone, shared filters) | **Zustand** in `stores/`                |

**R5.2: Never copy server data into other state.** Don't put a query result
into `useState` or a store and keep it "in sync". Read it from the query; to
change it, run a mutation and invalidate the query.

```tsx
// ✅ Good
const { data: record } = useEoRecord(id);

// ❌ Bad
const [record, setRecord] = useState<EoRecord>();
useEffect(() => {
  eoRecordApi.get(id).then((r) => setRecord(r.data));
}, [id]);
```

**R5.3: Derive, don't store.** If a value can be computed from props or
other state, compute it while rendering (with `useMemo` only if it's
expensive). Don't keep it in state and sync it with `useEffect`.

**R5.4: Zustand stores are small and named by topic.** One store per
concern (`authStore`, `softphoneStore`), file in `stores/`, typed state and
actions, components select only what they use:

```ts
// ✅ Good
const accessToken = useAuthStore((s) => s.accessToken);

// ❌ Bad: re-renders on any change to the store
const { accessToken } = useAuthStore();
```

**R5.5: Redux and new React contexts are not used for new state.** The
Redux store in `src/store/` is legacy (see Appendix A). Use React context
only to provide a dependency or rarely changing value to a subtree (theme,
settings). Don't use it as a state store.

---

## 6. Data fetching

All backend traffic follows one path:

```
component  →  hooks/use<Resource>.ts  →  api/<resource>.ts  →  api/client.ts  →  backend
            (React Query: cache,        (typed functions,      (axios instance:
             loading, errors, toasts)    no React)              auth, base URL)
```

**R6.1: Only `src/api/` calls the backend.** API functions use `apiClient`
from `@/api/client` and return typed data. No `fetch`, `axios` or
`apiClient` imports in components, pages, stores or `lib/`.

```ts
// ✅ Good: src/api/eoRecords.ts
export const eoRecordApi = {
  get: async (id: string): Promise<ApiResponse<EoRecord>> => {
    const res = await apiClient.get(`/eo-records/${id}`);
    return res.data;
  },
};
```

```tsx
// ❌ Bad: inside a component
useEffect(() => {
  axios.get(`${API_URL}/eo-records/${id}`).then(…);
}, [id]);
```

**R6.2: Components use hooks, never API objects.** Each resource has a hook
file with a query-key factory, query hooks and mutation hooks.

```ts
// ✅ Good: src/hooks/useEoRecords.ts
export const eoKeys = {
  all: ["eo"] as const,
  detail: (id: string) => [...eoKeys.all, "detail", id] as const,
};

export function useEoRecord(id: string) {
  return useQuery({
    queryKey: eoKeys.detail(id),
    queryFn: () => eoRecordApi.get(id),
    select: (res) => res.data,
    enabled: Boolean(id),
  });
}
```

**R6.3: Query keys come from the factory,** never inline arrays, so
invalidation can't miss.

```ts
// ✅ Good
queryClient.invalidateQueries({ queryKey: eoKeys.all });

// ❌ Bad
queryClient.invalidateQueries({ queryKey: ["eo-records"] });
```

**R6.4: Every query shows loading, error and empty states.** The error
state shows a translated message and a retry. Use the shared `ErrorState` and
`EmptyState` components in `components/common/` (to be added with the UI kit
ticket) instead of building new ones per page. Don't render `undefined` while
loading, and don't fail silently.

```tsx
// ✅ Good
const { data, isPending, isError, refetch } = useEoRecords(filter);
if (isPending) return <EoLoadNotice />;
if (isError) return <ErrorState onRetry={refetch} />;
if (data.items.length === 0)
  return <EmptyState message={t("eo.records.empty")} />;
return <EoRecordTable records={data.items} />;
```

**R6.5: Mutations handle their own feedback.** On success: invalidate the
affected keys and show a `sonner` toast if the user needs to know. On error:
turn the API error into a message with the shared helper
`getApiErrorMessage(err, fallback)` from `@/utils/apiError`, with a translated
fallback, and show it. Never show raw backend text or
`error.message` to users.

```ts
// ✅ Good
export function useTransitionEoRecord() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: eoWorkflowApi.transition,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: eoKeys.all });
      toast.success(t("eo.transition.success"));
    },
    onError: (err) =>
      toast.error(getApiErrorMessage(err, t("eo.transition.failed"))),
  });
}
```

**R6.6: No fetching in `useEffect`.** If you need data, write or reuse a
query hook. `useEffect` is for syncing with things outside React (DOM,
WebSocket, timers).

**R6.7: Real-time connections** (WebSocket, SIP) live in `lib/services/`
and update the React Query cache (`setQueryData` / `invalidateQueries`).
They don't hold their own copy of server data.

---

## 7. Forms and validation

**R7.1: One form library: React Hook Form + Zod** via `zodResolver`. No
hand-written `useState` per field and no manual `onSubmit` validation.

```tsx
// ✅ Good
const form = useForm<EoRecordFormValues>({
  resolver: zodResolver(eoRecordFormSchema),
  defaultValues: { title: "", priority: "medium" },
});

// ❌ Bad
const [title, setTitle] = useState("");
const [titleError, setTitleError] = useState("");
const onSubmit = () => { if (!title) setTitleError("Required"); … };
```

**R7.2: Shared validation lives in `src/lib/validation/`.**

- `common.ts` holds reusable Zod pieces (`requiredText`, `name`, `code`,
  `email`, `mobileNumber`) built on the rules in `utils/validations.ts`, so
  every form checks a phone number the same way.
- `<module>.ts` holds that module's form schemas, built from the common
  pieces (e.g. `lib/validation/eo.ts` exports `eoRecordFormSchema`).
- Schemas mirror the backend's rules. When a backend rule changes, change
  the schema in the same PR (or link the follow-up).

**R7.3: Form types come from the schema.** Use `z.infer`; don't write the
type by hand.

```ts
// ✅ Good
export type EoRecordFormValues = z.infer<typeof eoRecordFormSchema>;
```

**R7.4: Validation messages are i18n keys.** The schema holds a key; the
field component translates it.

```ts
// ✅ Good
title: z.string().trim().min(1, "validation.required"),

// ❌ Bad
title: z.string().min(1, "Title is required"),
```

**R7.5: Build fields from the shared `ui/` form components** (label,
input, error message), mark required fields with an asterisk, disable the
submit button while submitting, and show server-side field errors on the
matching field with `form.setError`.

---

## 8. Types

**R8.1: TypeScript is strict.** `strict: true` stays on in
`tsconfig.app.json`. The `type-check` pre-commit hook must pass.

**R8.2: No `any`.** Use the real type, a generic, or `unknown` and narrow
it. `// @ts-ignore` is not allowed; `// @ts-expect-error` is allowed only
with a comment saying why.

```ts
// ✅ Good
function getApiErrorMessage(error: unknown, t: TFunction): string {
  if (axios.isAxiosError<ApiErrorBody>(error)) { … }
  return t("common.unexpectedError");
}

// ❌ Bad
function getApiErrorMessage(error: any) {
  return error.response.data.message;
}
```

**R8.3: Where types live.**

- A type used by one file: in that file, above where it's used.
- Props types: in the component file (R3.3).
- A type used by more than one file: `src/types/<domain>.ts` (e.g.
  `types/eoRecord.ts`). Generic shared types such as `ApiResponse<T>` are in
  `types/index.ts`.
- Form value types: inferred from the schema (R7.3).

**R8.4: Prefer `type` over `interface`** for props, unions and API objects.
Use `interface` only when you need declaration merging (e.g. `Window`).

**R8.5: Import types with `import type`.** (`verbatimModuleSyntax` requires
it.)

**R8.6: No unsafe casts.** Don't use `as SomeType` to silence an error, and
don't use `!` unless the value is guaranteed (e.g. a required route param),
with a comment if it isn't obvious. Prefer union types over strings for
known values:

```ts
// ✅ Good
type EoPriority = "low" | "medium" | "high" | "critical";

// ❌ Bad
priority: string;
```

---

## 9. Internationalisation (i18n)

**R9.1: No hard-coded user-facing text.** Everything a user can see or hear
(labels, buttons, placeholders, `title`/`aria-label`, toasts, errors, empty
states) goes through `t()` from `react-i18next`. Log messages and test IDs
are not user-facing.

```tsx
// ✅ Good
const { t } = useTranslation();
<Button>{t("common.save")}</Button>
<Input placeholder={t("eo.recordForm.titlePlaceholder")} />

// ❌ Bad
<Button>Save</Button>
<Input placeholder="Enter title" />
```

**R9.2: Every key exists in both `en.json` and `ar.json`** in the same PR.
Don't commit an English string as a placeholder in `ar.json`; if the
translation isn't ready, say so in the PR description.

**R9.3: Key naming: `<module>.<screenOrComponent>.<element>`,** all
`camelCase`, at most three or four levels.

| Key                            | Use                                      |
| ------------------------------ | ---------------------------------------- |
| `common.save`, `common.cancel` | Words used everywhere (check here first) |
| `validation.required`          | Form validation messages                 |
| `eo.recordForm.title`          | A label on the EO record form            |
| `eo.transition.success`        | A toast from the EO transition flow      |
| `incidents.list.empty`         | The empty state of the incidents list    |

```jsonc
// ✅ Good
"eo": { "recordForm": { "submit": "Create record" } }

// ❌ Bad: the text as the key, unscoped, inconsistent casing
"Create Record": "Create record",
"eo_record_form_SubmitBtn": "Create record"
```

**R9.4: Use interpolation and plurals, not string joining.**

```tsx
// ✅ Good
t("eo.records.count", { count: total }) // keys: eo.records.count_one / count_other
// ❌ Bad
`${total} ${t("common.items")}`;
```

**R9.5: Format dates and numbers by locale.** Use the shared date helpers
and `constants/dateFormat.ts` with the current i18n language, not a hard-coded
format.

**R9.6: Backend data with two languages** (e.g. `name` / `name_ar`) is shown
with `useLocalizedField`, not with an `i18n.language === "ar" ? … : …`
check in each component.

---

## 10. Tests

Unit and component tests use **Vitest + Testing Library**. End-to-end tests
stay in `e2e/` with Playwright (see [`e2e/README.md`](../e2e/README.md)).

> Vitest is not yet installed. Setting it up (`npm run test`, jsdom,
> `@testing-library/react`, `@testing-library/user-event`) is its own
> Sprint 0 ticket. Until it lands, these rules apply to new tests as soon as
> the runner exists.

**R10.1: What must be tested.**

| Code                                                           | Required test                                       |
| -------------------------------------------------------------- | --------------------------------------------------- |
| Pure functions in `lib/` and `utils/`                          | Unit test: normal cases, edge cases, invalid input  |
| Zod schemas in `lib/validation/`                               | Valid and invalid examples for each rule            |
| Custom hooks with logic (not plain query wrappers)             | `renderHook` test                                   |
| Components with behaviour (forms, conditional UI, permissions) | Testing Library test of what the user sees and does |
| A bug fix                                                      | A test that fails before the fix and passes after   |

Purely presentational components and thin page wrappers don't need unit
tests.

**R10.2: Location and naming.** The test sits next to the file it tests,
with the same name plus `.test.ts` or `.test.tsx`.

```
src/lib/eoProgress.ts
src/lib/eoProgress.test.ts
src/components/eo/EoStateBadge.tsx
src/components/eo/EoStateBadge.test.tsx
```

**R10.3: Test behaviour, not implementation.** Query by role, label or
text, the way a user finds things. Use `user-event` for interaction. Don't
test internal state, class names, or call counts on private functions.

```tsx
// ✅ Good
render(<EoRecordForm onSubmit={onSubmit} />);
await user.click(screen.getByRole("button", { name: /create record/i }));
expect(await screen.findByText(/this field is required/i)).toBeInTheDocument();

// ❌ Bad
expect(wrapper.find(".error-text").length).toBe(1);
expect(component.state.titleError).toBe("Required");
```

**R10.4: Mock at the API boundary.** Mock the `api/` module (or the network
with MSW), not React Query or the hook under test. Each test creates its own
`QueryClient` so tests don't share cache.

**R10.5: Test names describe the behaviour:** `it("disables submit while
the record is saving")`, not `it("works")` or `it("test 1")`.

---

## 11. Pull requests and code review

Branch names, commit messages, PR size and merge rules are defined in
**CS-01 (Git and PR rules)** <!-- TODO: replace with the link to CS-01 once it is published -->.
This section adds the frontend checks a reviewer goes through.

**R11.1: The author runs these before asking for review.** The pre-commit
and pre-push hooks run most of them; don't bypass them with `--no-verify`.

- [ ] `npm run lint` passes with no new warnings
- [ ] `npm run type-check` passes
- [ ] `npm run build` passes
- [ ] Tests for the change are added (R10.1) and pass
- [ ] PR description says what changed, why, and how to check it, with
      screenshots for UI changes (in English **and** Arabic/RTL)

**R11.2: Reviewer checklist.** Each item points to the rule it checks.

| ✔   | Check                                                                          | Rule        |
| --- | ------------------------------------------------------------------------------ | ----------- |
| ☐   | New files are in the right folder and named correctly                          | §1, §2      |
| ☐   | No component over the size limit; one component per file; props typed          | R3.1–R3.3   |
| ☐   | UI built from `ui/` + Tailwind; no inline styles, hex colours or new CSS files | R4.1–R4.4   |
| ☐   | Layout works in RTL (logical classes)                                          | R4.5        |
| ☐   | Server data comes from React Query, not copied into state                      | R5.1–R5.2   |
| ☐   | No backend calls outside `src/api/`; no fetching in `useEffect`                | R6.1, R6.6  |
| ☐   | Loading, error and empty states handled; errors translated                     | R6.4–R6.5   |
| ☐   | Forms use React Hook Form + shared Zod schemas                                 | R7.1–R7.2   |
| ☐   | No `any`, no `@ts-ignore`, no unsafe casts                                     | R8.2, R8.6  |
| ☐   | No hard-coded user text; keys added to `en.json` and `ar.json`                 | R9.1–R9.3   |
| ☐   | Required tests present and testing behaviour                                   | R10.1–R10.3 |
| ☐   | No `console.log`, commented-out code, or unrelated changes                     | R11.4       |

**R11.3: How to leave a style comment.** Cite the rule ID and keep it
short: _"R9.1: hard-coded 'Save', please use `common.save`."_ A comment that
doesn't cite a rule is a suggestion (prefix it `nit:` or `suggestion:`), and
the author can decide. If a pattern keeps coming up without a rule, propose
one by PR to this document instead of debating it in the feature PR.

**R11.4: Keep the diff clean.** No `console.log` (ESLint warns), no
commented-out code, no drive-by reformatting of files you didn't otherwise
change, no unrelated refactors. Moving a legacy file into the right folder is
welcome, in its own commit.

---

## Appendix A: legacy folders and migration

These exist today and are **frozen**: don't add new files to them. When you
substantially change a file in one, move it to the target in the same PR (as
its own commit).

| Legacy                                                                       | Target                                  | Notes                                         |
| ---------------------------------------------------------------------------- | --------------------------------------- | --------------------------------------------- |
| `src/components/ui/` (`Button.tsx`, `Modal.tsx`, …)                          | `src/ui/` shadcn components             | Replace usages with the shadcn equivalent     |
| `src/store/` (Redux Toolkit) and `hooks/redux.ts`                            | Zustand in `src/stores/` or React Query | Server data goes to React Query               |
| `src/services/reportTemplateApi.ts`                                          | `src/api/reportTemplates.ts`            | All HTTP code lives in `api/`                 |
| `@heroicons/react` icons                                                     | `lucide-react`                          | R4.6                                          |
| `useState`-per-field forms                                                   | React Hook Form + Zod                   | R7.1                                          |
| Components over 400 lines (e.g. `EoTransitionModal.tsx`, `EoRecordForm.tsx`) | Split per R3.5                          | Split when you next change them substantially |

## Appendix B: what the tools enforce

| Rule area                                                 | Tool                                          | Status                                                                       |
| --------------------------------------------------------- | --------------------------------------------- | ---------------------------------------------------------------------------- |
| Formatting (quotes, semicolons, wrapping, import order)   | Prettier via lint-staged                      | Prettier config: Sprint 0 ticket                                             |
| `no-explicit-any`, unused vars, hooks rules, `no-console` | ESLint                                        | Several rules are `warn` today; raising them to `error` is a Sprint 0 ticket |
| Strict types                                              | `tsc` (`npm run type-check`), pre-commit hook | In place                                                                     |
| Build passes                                              | `npm run build`, pre-push hook                | In place                                                                     |
| Unit tests                                                | Vitest                                        | Sprint 0 ticket                                                              |

When a rule here moves into a tool, note it in this table and reviewers stop
checking it by hand.
