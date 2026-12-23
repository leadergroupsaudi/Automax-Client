# Frontend Coding Standards

> **Status:** DRAFT v0.1 for team review (day 3). Once every comment is resolved, merge into the repository and link from the README.
> **Applies to:** the whole frontend (`src/`). **Stack:** React 19, TypeScript, Vite, Tailwind CSS 4, shadcn/ui, TanStack Query, Zustand, React Hook Form + Zod, i18next, Vitest + Testing Library.

## How to use this document

- Every rule has a number (e.g. **FOL-2**). In a code review, cite the number instead of arguing taste: "See FOL-2".
- **MUST** = enforced by review (and by lint where possible). **SHOULD** = default; deviate only with a comment explaining why.
- If a rule is wrong or missing, change the document in a PR. Do not work around it silently.
- Formatting (quotes, semicolons, line width, import order) is **not discussed in review**. Prettier and ESLint decide. Run `npm run format` and `npm run lint` before pushing.

## Contents

1. [Folders](#1-folders)
2. [Naming](#2-naming)
3. [Components](#3-components)
4. [Styling](#4-styling)
5. [State](#5-state)
6. [Data fetching](#6-data-fetching)
7. [Forms](#7-forms)
8. [Types](#8-types)
9. [i18n](#9-i18n)
10. [Tests](#10-tests)
11. [PR and code review](#11-pr-and-code-review)
12. [Open points for the team](#12-open-points-for-the-team)

---

## 1. Folders

Code is grouped by **kind** at the top level and by **feature/domain** inside each kind.

```
src/
├── pages/            # Route-level components, one per route. Thin: compose modules/components.
├── components/
│   ├── ui/           # shadcn/ui primitives (Button, Dialog...). Generated; do not hand-edit logic.
│   ├── common/       # Shared, app-wide components (DataTable, PageHeader, ConfirmDialog)
│   └── <feature>/    # Feature components (incidents/, requests/, reports/ ...)
├── hooks/            # Custom hooks. Shared ones at the root, feature hooks may sit beside their feature.
├── api/              # API layer: one file per backend resource (axios calls only)
├── services/         # Non-HTTP app logic (websocket, SIP, export, storage)
├── stores/           # Zustand stores (client/UI state only)
├── types/            # Shared TypeScript types
├── lib/ utils/       # Pure helpers (no React, no side effects)
├── constants/        # App-wide constants and enums
├── i18n/             # i18n setup + locales/<lang>.json
└── styles/           # Tailwind theme / global CSS only
```

**Rules**

- **FOL-1 (MUST)** A **page** lives in `pages/` and only wires things together (layout, hooks, feature components). No raw API calls, no large JSX trees.
- **FOL-2 (MUST)** A component used by **one feature** lives in `components/<feature>/`. Move it to `components/common/` only when a **second** feature needs it.
- **FOL-3 (MUST)** shadcn primitives live **only** in `components/ui/`. Compose them elsewhere; do not fork them in feature folders.
- **FOL-4 (MUST)** All HTTP calls live in `api/`. `services/` is for non-HTTP logic (see [6](#6-data-fetching)).
- **FOL-5 (MUST)** Hooks live in `hooks/` (or beside their feature). A hook that wraps a query/mutation is named after the resource: `hooks/useGoals.ts` wraps `api/goals.ts`.
- **FOL-6 (MUST)** Types used in 2+ files live in `types/`. A type used by one file stays in that file.
- **FOL-7 (SHOULD)** No deep nesting: max 3 levels under `components/<feature>/`. No `index.ts` barrel files that re-export whole folders (they hurt tree shaking and hide imports).
- **FOL-8 (MUST)** Use the `@/` alias for anything outside the current feature folder. Use relative imports only inside the same folder.
- **FOL-9 (MUST)** Feature code must not import from another feature's folder. Share through `common/`, `hooks/`, `types/` or `lib/`.

```tsx
// Good: feature-local component, alias import for shared code
// src/components/incidents/IncidentStatusBadge.tsx
import { Badge } from "@/components/ui/badge";
import type { Incident } from "@/types/incident";

// Bad: reaching into another feature, long relative path
import { RequestRow } from "../../requests/RequestRow";
```

---

## 2. Naming

| Thing                              | Convention                                       | Example                              |
| ---------------------------------- | ------------------------------------------------ | ------------------------------------ |
| Component file                     | `PascalCase.tsx`, same name as the component     | `IncidentCard.tsx`                   |
| Page file                          | `PascalCase` + `Page.tsx`                        | `LoginPage.tsx`                      |
| Hook file                          | `camelCase.ts`, starts with `use`                | `useIncidentsList.ts`                |
| API / service / util file          | `camelCase.ts`                                   | `incidentDrafts.ts`, `formatDate.ts` |
| Type file                          | `camelCase.ts`, singular noun                    | `incident.ts`                        |
| Store file                         | `camelCase` + `Store.ts`                         | `authStore.ts`                       |
| Test file                          | same name + `.test.ts(x)`                        | `IncidentCard.test.tsx`              |
| Non-shadcn folder                  | `camelCase` or single lowercase word             | `components/incidents/`              |
| shadcn files (`components/ui/`)    | `kebab-case.tsx` (shadcn default; do not rename) | `alert-dialog.tsx`                   |
| Component, type, interface, enum   | `PascalCase`                                     | `IncidentCard`, `Incident`           |
| Hook                               | `useXxx`                                         | `usePermissions`                     |
| Variable, function, parameter      | `camelCase`                                      | `selectedIncident`                   |
| Boolean                            | prefix `is` / `has` / `can` / `should`           | `isLoading`, `canEdit`               |
| Event handler (function)           | `handleXxx`; handler **props** are `onXxx`       | `handleSubmit`, `onSelect`           |
| Constant (module-level, immutable) | `UPPER_SNAKE_CASE`                               | `MAX_UPLOAD_SIZE_MB`                 |
| Zod schema                         | `camelCase` + `Schema`                           | `incidentFormSchema`                 |
| Query key factory                  | `camelCase` + `Keys`                             | `incidentKeys`                       |

**Rules**

- **NAM-1 (MUST)** One exported component per file; the file name equals the component name.
- **NAM-2 (MUST)** Names say what a thing **is**, not how it is built: `UserTable`, not `Table2` or `NewUserTable`.
- **NAM-3 (MUST)** No type prefixes or suffixes like `IUser` or `UserType`. Use `User`. Props are `<Component>Props`; API payloads are `<Thing>Request` / `<Thing>Response`.
- **NAM-4 (MUST)** No abbreviations except well-known ones (`id`, `url`, `api`, `ctx`). `btn`, `usr`, `tmp` are rejected.
- **NAM-5 (MUST)** Enum-like values use a string-literal union or `as const` object, not TypeScript `enum`.

```tsx
// Good
export const MAX_UPLOAD_SIZE_MB = 10;
export type IncidentStatus = "open" | "in_progress" | "closed";
interface IncidentCardProps {
  incident: Incident;
  onSelect: (id: string) => void;
}
const isOverdue = dueDate < now;

// Bad
export const maxUploadSize = 10;
export type IIncidentStatusType = "open" | "closed";
const overdue = dueDate < now; // boolean without prefix
```

---

## 3. Components

- **CMP-1 (MUST)** **Function components only**, no classes (except an error boundary, which React still requires as a class).
- **CMP-2 (MUST)** **One component per file** (NAM-1). Tiny private helpers used only by that component may sit in the same file but must not be exported.
- **CMP-3 (MUST)** **Size limit: 250 lines per component file** (JSX + logic, excluding imports and types). ESLint `max-lines` warns at 250 and errors at 400. If you hit it, split (CMP-6).
- **CMP-4 (MUST)** Props are typed with a named `interface <Component>Props` declared above the component. No inline object types for more than 1 prop, no `React.FC`, no `any`, no `{...props}` pass-through unless extending a native element's props on purpose.
- **CMP-5 (MUST)** **Max 7 props.** More than that is a sign the component does too much. Group related props into an object or split the component.
- **CMP-6 (MUST)** **Split when** any of these is true:
  1. The file passes the size limit.
  2. A block of JSX is repeated, or rendered in a `.map()` with more than ~15 lines of JSX (extract the row/item).
  3. A part has its own state or effect unrelated to the rest.
  4. Logic and markup are tangled: move logic into a custom hook, keep the component presentational.
  5. You need to name a section with a comment ("// header", "// filters"): that is a component name.
- **CMP-7 (MUST)** Components are **pure render functions of props/state**. Side effects live in hooks (`useEffect` only for syncing with something outside React). Do not derive state in an effect; compute it during render.
- **CMP-8 (MUST)** Use stable `key` values (ids). Never use the array index for lists that can reorder, insert or delete.
- **CMP-9 (SHOULD)** Do not memoise (`useMemo`, `useCallback`, `memo`) by default. Add it only when you measured a problem or the value is a dependency of another hook.
- **CMP-10 (MUST)** Use named exports for components and hooks. Default exports only for pages if the router needs lazy loading.
- **CMP-11 (MUST)** No nested component definitions (a component declared inside another component's body).

```tsx
// Good
interface IncidentCardProps {
  incident: Incident
  onSelect: (id: string) => void
}

export function IncidentCard({ incident, onSelect }: IncidentCardProps) {
  const { t } = useTranslation()
  return (
    <Card onClick={() => onSelect(incident.id)}>
      <CardTitle>{incident.title}</CardTitle>
      <Badge>{t(`incident.status.${incident.status}`)}</Badge>
    </Card>
  )
}

// Bad: React.FC, any, inline type, logic + fetch inside the component
export const IncidentCard: React.FC<any> = ({ incident }) => {
  const [data, setData] = useState([])
  useEffect(() => { axios.get('/incidents').then(r => setData(r.data)) }, [])
  ...
}
```

---

## 4. Styling

- **STY-1 (MUST)** **One UI kit: shadcn/ui** (Radix primitives). Before creating a UI element (button, dialog, select, table, toast, tabs...), check `components/ui/`. If it is missing, add it with the shadcn CLI. Do not install another component library (MUI, Ant, Chakra, etc.).
- **STY-2 (MUST)** **Tailwind utility classes are the only way to style.** No `style={{ }}` props, no `.css`/`.scss` files for components, no CSS-in-JS, no `<style>` tags.
- **STY-3 (MUST)** Allowed exceptions (each needs a one-line comment): a value that is truly dynamic at runtime and cannot be a class (e.g. a computed width in px from a chart/map/drag handler) via a CSS variable or `style`; and 3rd-party library overrides (Leaflet, XYFlow) in `styles/`.
- **STY-4 (MUST)** Use **theme tokens**, not raw values: `bg-primary`, `text-muted-foreground`, `border-border`, spacing scale (`p-4`). No hex colors, no arbitrary values (`w-[137px]`, `text-[#ff0000]`) unless the design system has no token. Add a token to the theme instead.
- **STY-5 (MUST)** Merge conditional classes with `cn()` (`clsx` + `tailwind-merge`). No string concatenation or template-literal class building.
- **STY-6 (MUST)** Variants (size, intent) use `class-variance-authority` (`cva`), as shadcn does. No stacks of ternaries.
- **STY-7 (MUST)** **RTL/LTR safe.** The app ships Arabic and English. Use logical utilities: `ms-*`/`me-*`, `ps-*`/`pe-*`, `start-*`/`end-*`, `text-start`. Do not use `ml-*`, `mr-*`, `left-*`, `right-*`, `text-left` for layout that must flip.
- **STY-8 (SHOULD)** Do not edit shadcn primitives to fit one screen. Pass `className` or add a variant. If the whole app needs the change, change the primitive once.
- **STY-9 (MUST)** Icons come from `lucide-react` (preferred) or the existing Heroicons set. Do not add another icon pack.

```tsx
// Good
<Button variant="destructive" size="sm" className={cn('ms-2', isBusy && 'opacity-50')}>
  {t('common.delete')}
</Button>

// Bad
<button style={{ marginLeft: 8, background: '#e00' }} className={'btn ' + (isBusy ? 'busy' : '')}>
  Delete
</button>
```

---

## 5. State

Pick the **lowest** option that works. Go down this list in order:

| #   | Kind of state                                            | Tool                                | Examples                                       |
| --- | -------------------------------------------------------- | ----------------------------------- | ---------------------------------------------- |
| 1   | Used by one component (or a parent and its direct child) | `useState` / `useReducer`           | open/closed dialog, input text, tab            |
| 2   | Shareable/bookmarkable view state                        | URL (search params / route params)  | filters, page number, selected tab, id         |
| 3   | Data that **lives on the server**                        | **TanStack Query**                  | lists, details, permissions, lookups           |
| 4   | Form values                                              | React Hook Form (see [7](#7-forms)) | all forms                                      |
| 5   | Client state shared across distant components            | **Zustand** store                   | auth session, theme, sidebar, current language |
| 6   | Needed by a whole subtree, rarely changes                | React Context                       | theme provider, i18n                           |

**Rules**

- **STA-1 (MUST)** **Server data never goes into Zustand/Context/`useState`.** TanStack Query is the cache and single source of truth. Do not copy query results into local state; derive from `data` or use `select`.
- **STA-2 (MUST)** Start local. Lift state to the nearest common parent. Reach for a store only when passing props through 3+ levels, or unrelated parts of the tree need it.
- **STA-3 (MUST)** One Zustand store per domain (`authStore`, `uiStore`), small, in `stores/`. Components read with a **selector** (`useAuthStore(s => s.user)`), never the whole store.
- **STA-4 (MUST)** Derived values are computed, not stored. If it can be calculated from other state, do not keep it in state.
- **STA-5 (SHOULD)** Filters, pagination and sort state belong in the URL so links and refresh work.
- **STA-6 (MUST)** Never store secrets or tokens in a store that is persisted to `localStorage` without agreeing it in review.

```tsx
// Good: server state in Query, UI state local
const { data: incidents = [] } = useIncidentsList(filters);
const [isFilterOpen, setIsFilterOpen] = useState(false);

// Bad: server data copied into a store and kept in sync by hand
useEffect(() => {
  incidentStore.setIncidents(data);
}, [data]);
```

---

## 6. Data fetching

The flow is always: **component → hook → `api/` function → axios client**.

- **DAT-1 (MUST)** **Every HTTP request goes through the API layer** (`src/api/`), which uses the single shared axios instance (`api/client.ts`). No `fetch`, `axios.get(...)`, or raw URLs in components, hooks, stores or pages.
- **DAT-2 (MUST)** One file per backend resource in `api/` (`goals.ts`, `reports.ts`). Functions are **typed**: parameters and the return type (`Promise<Goal[]>`). They return **data**, not the axios response, and contain no React code.
- **DAT-3 (MUST)** Components get data **only through a custom hook** built on TanStack Query (`useQuery` / `useMutation`) in `hooks/`. **No fetching inside random components** and no `useEffect` + `setState` fetching.
- **DAT-4 (MUST)** Query keys come from a **key factory** per resource, never ad-hoc string arrays scattered around.
- **DAT-5 (MUST)** **Every screen that loads data handles three states: loading, error, empty.** Use the shared `common/` components (skeleton/spinner, error state with retry, empty state). A blank screen or an infinite spinner is a bug.
- **DAT-6 (MUST)** Mutations **invalidate** the affected query keys on success and show feedback via the shared toast (`sonner`). Error messages are translated (see [9](#9-i18n)), not the raw server string.
- **DAT-7 (MUST)** Global concerns (auth header, token refresh, base URL, 401 handling) live in the axios client interceptors, not per call.
- **DAT-8 (SHOULD)** Do not call `refetch()` in effects to "keep things in sync". Use `invalidateQueries`, `staleTime` or polling options.
- **DAT-9 (MUST)** Sockets, SIP and other non-HTTP I/O go in `services/` and are exposed to components through a hook.

```ts
// src/api/goals.ts  (API layer)
import { client } from './client'
import type { Goal, GoalRequest } from '@/types/goal'

export const getGoals = async (): Promise<Goal[]> => (await client.get('/goals')).data
export const createGoal = async (body: GoalRequest): Promise<Goal> =>
  (await client.post('/goals', body)).data

// src/hooks/useGoals.ts  (hook)
export const goalKeys = { all: ['goals'] as const }
export const useGoals = () => useQuery({ queryKey: goalKeys.all, queryFn: getGoals })
export const useCreateGoal = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: createGoal,
    onSuccess: () => qc.invalidateQueries({ queryKey: goalKeys.all }),
  })
}

// component
const { data, isLoading, isError, refetch } = useGoals()
if (isLoading) return <PageSkeleton />
if (isError) return <ErrorState onRetry={refetch} />
if (!data?.length) return <EmptyState />
```

```tsx
// Bad: fetching in a component
useEffect(() => {
  fetch("/api/goals")
    .then((r) => r.json())
    .then(setGoals);
}, []);
```

---

## 7. Forms

- **FRM-1 (MUST)** **One form library: React Hook Form.** No uncontrolled hand-rolled forms, no Formik, no one-off `useState` per field for real forms (a single search box is fine).
- **FRM-2 (MUST)** **One validation approach: a Zod schema** connected with `zodResolver` (`@hookform/resolvers/zod`). Validation rules are never written inline in JSX.
- **FRM-3 (MUST)** The schema is the **source of truth for the form type**: `type FormValues = z.infer<typeof schema>`. Do not write the type by hand.
- **FRM-4 (MUST)** **Shared validation lives in one place** (`lib/validation/`): reusable field rules (email, phone, national ID, required text, max lengths, file size/type). Form schemas compose these; they do not re-implement them. This is also where the backend's limits are mirrored.
- **FRM-5 (MUST)** Validation messages are **i18n keys**, not text (`z.string().min(1, 'validation.required')`), translated at display time.
- **FRM-6 (MUST)** Use the shadcn `Form` / `Field` components so labels, errors and `aria-*` wiring are consistent. Show the field error under the field; show server errors via toast or `setError`.
- **FRM-7 (MUST)** Always set `defaultValues`. Disable the submit button while submitting (`formState.isSubmitting` or mutation `isPending`) to prevent double submit.
- **FRM-8 (SHOULD)** Warn on unsaved changes for long forms (`useUnsavedChangesPrompt`).

```tsx
// Good
const loginSchema = z.object({
  email: emailRule, // from lib/validation
  password: z.string().min(1, "validation.required"),
});
type LoginValues = z.infer<typeof loginSchema>;

const form = useForm<LoginValues>({
  resolver: zodResolver(loginSchema),
  defaultValues: { email: "", password: "" },
});
```

```tsx
// Bad: inline rules, hand-written type, hard-coded text
<input
  {...register("email", { required: "Email is required", pattern: /.+@.+/ })}
/>
```

---

## 8. Types

- **TYP-1 (MUST)** **TypeScript strict mode** stays on (`"strict": true`). No `// @ts-ignore`. `// @ts-expect-error` only with a reason and a ticket.
- **TYP-2 (MUST)** **No `any`** (explicit or implicit). ESLint `@typescript-eslint/no-explicit-any` is an error. Use `unknown` and narrow it (type guard or Zod `parse`), or a generic.
- **TYP-3 (MUST)** Avoid type assertions (`as Foo`, `!`). If you need one, narrow properly instead. `as const` is fine.
- **TYP-4 (MUST)** Functions exported from `api/`, hooks and utils have **explicit return types**. Inside components, let inference work.
- **TYP-5 (MUST)** Prefer `interface` for object shapes and props; `type` for unions, intersections, mapped and utility types.
- **TYP-6 (MUST)** **Shared types live in `src/types/`**, one file per domain (`incident.ts`, `user.ts`), imported with `import type`. API request/response types sit there too, named `XxxRequest` / `XxxResponse`.
- **TYP-7 (SHOULD)** Do not duplicate a type that can be derived: `z.infer` for forms, `Pick`/`Omit`/`Partial` for variations.
- **TYP-8 (MUST)** Model optional data honestly: `string | null` or `field?: string`, not empty-string sentinels. No `Object`, `Function` or `{}` types.
- **TYP-9 (MUST)** Data from outside (API, `localStorage`, `postMessage`, URL) is `unknown` until validated or typed at the boundary (API layer).

```ts
// Good
export interface Incident {
  id: string;
  title: string;
  status: IncidentStatus;
  assigneeId: string | null;
}
function parse(input: unknown): Incident {
  return incidentSchema.parse(input);
}

// Bad
function handle(data: any) {
  return (data as Incident).title;
}
```

---

## 9. i18n

The app is bilingual (Arabic RTL, English LTR) using `i18next` / `react-i18next`. Locale files: `src/i18n/locales/ar.json`, `en.json`.

- **I18-1 (MUST)** **No hard-coded user-facing text** in JSX, props, toasts, `placeholder`, `title`, `aria-label`, validation messages, enum labels, `document.title` or `alert`. Everything goes through `t('key')`.
- **I18-2 (MUST)** A key is added to **all** locale files in the same PR. A missing translation fails review.
- **I18-3 (MUST)** **Key naming:** lowercase `camelCase` segments, dot-separated, structured `<scope>.<area>.<element>`:
  - `common.*` shared words (`common.save`, `common.cancel`)
  - `<feature>.<screen|area>.<element>` (`incident.list.title`, `incident.form.submit`)
  - `validation.*` for validation messages (`validation.required`)
  - `errors.*` for error messages (`errors.network`)
  - `enums.<enumName>.<value>` for enum labels (`enums.incidentStatus.closed`)
- **I18-4 (MUST)** Keys describe **meaning/place**, not the English text (`incident.form.submit`, not `incident.sendTheForm`). Never use the text itself as a key.
- **I18-5 (MUST)** Use interpolation and plurals, never string concatenation: `t('incident.count', { count })`, not `'You have ' + n + ' incidents'`.
- **I18-6 (MUST)** No dynamically built keys unless the full set of values is a known union (`t(\`enums.incidentStatus.${status}\`)` is allowed).
- **I18-7 (MUST)** Format dates, numbers and currency with the shared formatters (`date-fns` with the active locale / `Intl`), not by hand.
- **I18-8 (MUST)** Do not translate data that comes from the server (user-entered names, titles). Backend-localised fields use `useLocalizedField`.
- **I18-9 (SHOULD)** Strings that are logs, dev-only messages and code identifiers are not translated.

```tsx
// Good
<Button>{t('incident.form.submit')}</Button>
<Input placeholder={t('incident.form.titlePlaceholder')} />

// Bad
<Button>Submit</Button>
toast.error('Something went wrong')
```

---

## 10. Tests

**Tooling:** Vitest (runner) + React Testing Library + `@testing-library/user-event` + `@testing-library/jest-dom`. API mocking with MSW. E2E (Playwright) lives in `e2e/` and is outside this section.

**What must be tested**

- **TST-1 (MUST)** Every **new or changed** piece of the following needs a unit test in the same PR:
  1. Pure utilities and formatters (`lib/`, `utils/`).
  2. **Shared validation schemas** (valid and invalid cases, each rule).
  3. Custom hooks with logic (state, derived data, query/mutation hooks).
  4. Shared components in `components/common/` and every non-trivial feature component (renders, interaction, states).
  5. Zustand stores (actions and selectors).
  6. Every bug fix: a test that fails before the fix.
- **TST-2 (SHOULD)** Not required: shadcn primitives in `ui/`, pure layout wrappers, type-only files, and thin API functions with no logic.
- **TST-3 (MUST)** Test **behaviour as a user sees it**, not implementation: query by role/label/text (`getByRole`, `getByLabelText`), interact with `userEvent`. No testing of internal state, hook calls or CSS class names. Use `data-testid` only as a last resort.
- **TST-4 (MUST)** Components are tested for their **loading, error and empty states** when they fetch data (DAT-5).
- **TST-5 (MUST)** Mock the network at the boundary (MSW) or mock the `api/` module. Never hit a real backend. Tests must be deterministic: no real timers/randomness without control, no order dependence.
- **TST-6 (MUST)** Render with a shared `renderWithProviders` helper (QueryClient with retries off, router, i18n) from `test/utils`.
- **TST-7 (SHOULD)** Aim for sensible coverage on `lib/`, validation and hooks (target 80%); do not chase a number for UI. A failing or skipped test is never merged (`.skip`/`.only` are lint errors).

**Location and naming**

- **TST-8 (MUST)** Unit tests sit **next to the file they test**, same base name, `.test.ts` / `.test.tsx`:
  ```
  components/incidents/IncidentCard.tsx
  components/incidents/IncidentCard.test.tsx
  lib/validation/rules.ts
  lib/validation/rules.test.ts
  ```
- **TST-9 (MUST)** Shared test helpers, MSW handlers and fixtures live in `src/test/` (`setup.ts`, `utils.tsx`, `handlers.ts`, `fixtures/`).
- **TST-10 (MUST)** Test names read as sentences: `describe('IncidentCard')` → `it('calls onSelect with the incident id when clicked')`. Structure each test as arrange / act / assert.

```tsx
describe("LoginForm", () => {
  it("shows a required error when the email is empty", async () => {
    renderWithProviders(<LoginForm />);
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));
    expect(await screen.findByText(/email is required/i)).toBeInTheDocument();
  });
});
```

---

## 11. PR and code review

> **Git and PR rules (branch names, commit messages, PR size, merge strategy) are defined in CS-01.** This section only adds the frontend review checklist. If the two ever disagree, CS-01 wins and this section gets fixed. <!-- TODO: link to CS-01 document once its location is final -->

**Author, before requesting review**

- [ ] `npm run lint`, `npm run type-check`, `npm run format:check` and unit tests pass locally (CI will block otherwise).
- [ ] PR follows the CS-01 title/description template, links the ticket, and is small enough to review in one sitting.
- [ ] Screenshots or a short recording for UI changes (both RTL and LTR if layout changed).
- [ ] You re-read your own diff and removed debug code, `console.log`, commented-out code and unused imports.

**Reviewer checklist** (cite the rule number in comments)

| Area          | Check                                                              | Rule     |
| ------------- | ------------------------------------------------------------------ | -------- |
| Structure     | File in the right folder; no cross-feature imports; `@/` alias     | FOL-1…9  |
| Naming        | Files, components, hooks, booleans, constants follow the table     | NAM-1…5  |
| Components    | Under size limit, props typed, one per file, split where needed    | CMP-1…11 |
| Styling       | shadcn + Tailwind only, tokens, `cn()`, RTL-safe, no inline styles | STY-1…9  |
| State         | Lowest suitable level; server data only in Query                   | STA-1…6  |
| Data          | All calls via `api/` + hook; loading/error/empty handled           | DAT-1…9  |
| Forms         | RHF + Zod, shared rules, i18n messages                             | FRM-1…8  |
| Types         | No `any`, no unsafe assertions, shared types in `types/`           | TYP-1…9  |
| i18n          | No hard-coded text, keys in all locales, key naming                | I18-1…9  |
| Tests         | New logic and bug fixes covered; behaviour-based                   | TST-1…10 |
| Logic         | Edge cases, error paths, security (XSS, permissions), performance  | n/a      |
| Accessibility | Labels, keyboard use, focus, contrast                              | n/a      |

**Review conduct**

- **PRV-1 (MUST)** **Review logic first.** If Prettier/ESLint would catch it, do not comment on it; fix the tool config instead.
- **PRV-2 (MUST)** A **style comment must cite a section of this document** (e.g. "STY-4: use a token, not `#e00`"). If no rule exists, it is a suggestion (prefix `nit:`, non-blocking) and, if it keeps coming up, becomes a proposed change to this document.
- **PRV-3 (MUST)** Prefix comments so the author knows what blocks: `blocker:` (must fix), `suggestion:`, `nit:`, `question:`.
- **PRV-4 (SHOULD)** First review response within 1 working day. Authors resolve every comment (fix or reply) before merge.
- **PRV-5 (MUST)** Approve when the PR is clearly better than before and follows the rules, not when it matches your personal taste.

---

## 12. Open points for the team

Items the draft author could not settle alone. Resolve each in the day-3 review, then delete this section.

1. **Folder layout:** the draft follows the existing `src/` layout (`api`, `hooks`, `stores`, `components/<feature>`). There is also a top-level `src/ui` folder and `docs/eo/` containing stray `.tsx` page files. Confirm what belongs where and whether those get moved or removed.
2. **Component size limit:** 250 lines (warn) / 400 (error). Is that right, given the current large files?
3. **Existing code:** do we fix old violations as we touch files ("boy-scout rule") or in a dedicated cleanup ticket? The draft suggests boy-scout only for files you are already editing.
4. **Test coverage target:** 80% for `lib/`, validation and hooks. Agree, change or drop.
5. **Icons:** `lucide-react` and Heroicons are both installed. Pick one (the draft prefers Lucide).
6. **CS-01 link:** add the final link/path to the Git and PR rules in section 11.
7. **Vitest + Testing Library + MSW** are not installed yet; the Sprint 0 unit-test ticket adds them.
8. **Repository name:** the ticket says EO-Client; this checkout is `Automax-Client`. Confirm the target repo before merge.

---

## Change log

| Version | Date       | Author | Notes                       |
| ------- | ---------- | ------ | --------------------------- |
| 0.1     | 2026-12-22 | FE-1   | First draft for team review |
