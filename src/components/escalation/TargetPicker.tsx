import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plus, X, Users, Loader2 } from "lucide-react";
import { departmentApi, escalationPolicyApi, roleApi } from "@/api/admin";
import type { Department, Role, User } from "@/types";
import { cn } from "@/lib/utils";
import { TreeSelect } from "@/components/ui";
import type { TreeSelectNode } from "../../utils/treeUtils";

export interface TargetEntry {
  id?: string; // backend UUID — present when loaded from an existing policy
  department_id?: string;
  department_name?: string;
  role_id?: string;
  role_name?: string;
  policy_departments?: boolean; // the role in every department of the policy
  excluded_user_ids: string[];
  resolved_users?: User[];
}

interface TargetPickerProps {
  value: TargetEntry[];
  onChange: (targets: TargetEntry[]) => void;
  disabled?: boolean;
  policyId?: string; // when editing an existing policy, enables the dedicated exclude endpoint
  hideUsers?: boolean; // show only department and role, not the people
  policyDepartmentsLabel?: string; // e.g. "Legal Affairs + Protocol": offers all the policy's departments as one choice
}

// the department choice that stands for all the policy's departments
const POLICY_DEPARTMENTS = "policy-departments";

/** Flatten a Department tree into a lookup map */
function buildDeptMap(
  nodes: Department[],
  map: Map<string, Department> = new Map(),
) {
  for (const n of nodes) {
    map.set(n.id, n);
    if (n.children?.length) buildDeptMap(n.children, map);
  }
  return map;
}

/** Convert Department[] tree → TreeSelectNode[] */
function toTreeNodes(depts: Department[]): TreeSelectNode[] {
  return depts.map((d) => ({
    id: d.id,
    name: d.name,
    children: d.children?.length ? toTreeNodes(d.children) : undefined,
  }));
}

/**
 * Dept (hierarchical tree) + Role (filtered to dept) → auto-populate users → allow removing users.
 */
const TargetPicker: React.FC<TargetPickerProps> = ({
  value,
  onChange,
  disabled,
  policyId,
  hideUsers,
  policyDepartmentsLabel,
}) => {
  const { t } = useTranslation();

  // Draft state
  const [draftDeptId, setDraftDeptId] = useState("");
  const [draftRoleId, setDraftRoleId] = useState("");
  const [deptRoles, setDeptRoles] = useState<Role[]>([]);
  const [rolesLoading, setRolesLoading] = useState(false);

  // Dept tree
  const { data: treeData } = useQuery({
    queryKey: ["departments", "tree"],
    queryFn: () => departmentApi.getTree(),
  });
  const deptTree: Department[] = treeData?.data || [];
  const deptMap = buildDeptMap(deptTree);
  const treeNodes = policyDepartmentsLabel
    ? [
        { id: POLICY_DEPARTMENTS, name: policyDepartmentsLabel },
        ...toTreeNodes(deptTree),
      ]
    : toTreeNodes(deptTree);
  const forPolicyDepartments = draftDeptId === POLICY_DEPARTMENTS;

  // All system roles — shown when no department is selected
  const { data: allRolesData } = useQuery({
    queryKey: ["roles"],
    queryFn: () => roleApi.list(),
  });
  const allRoles: Role[] = allRolesData?.data || [];
  const roleOptions =
    draftDeptId && !forPolicyDepartments ? deptRoles : allRoles;

  // When draft dept changes → fetch its roles; fall back to all roles when no dept selected
  useEffect(() => {
    setDraftRoleId("");
    setDeptRoles([]);
    if (!draftDeptId || draftDeptId === POLICY_DEPARTMENTS) return;

    setRolesLoading(true);
    departmentApi
      .getById(draftDeptId)
      .then((res) => {
        setDeptRoles(res.data?.roles || []);
      })
      .catch(() => setDeptRoles([]))
      .finally(() => setRolesLoading(false));
  }, [draftDeptId]);

  const resolveMutation = useMutation({
    mutationFn: (req: { department_id?: string; role_id?: string }) =>
      escalationPolicyApi.resolveUsers(req),
    onSuccess: (res, vars) => {
      const resolved = res.data || [];
      const deptName = vars.department_id
        ? deptMap.get(vars.department_id)?.name
        : undefined;
      const roleList = vars.department_id ? deptRoles : allRoles;
      const roleName = vars.role_id
        ? roleList.find((r) => r.id === vars.role_id)?.name
        : undefined;
      const newEntry: TargetEntry = {
        department_id: vars.department_id,
        department_name: deptName,
        role_id: vars.role_id,
        role_name: roleName,
        excluded_user_ids: [],
        resolved_users: resolved,
      };
      // Use valueRef (not stale closure) to avoid overwriting concurrent updates
      onChange([...valueRef.current, newEntry]);
      setDraftDeptId("");
      setDraftRoleId("");
    },
  });

  // Auto-resolve users for entries loaded from backend (resolved_users is undefined)
  const resolvingKeysRef = useRef(new Set<string>());
  const valueRef = useRef(value);
  valueRef.current = value;

  useEffect(() => {
    const pending = value
      .map((entry, idx) => ({ entry, idx }))
      .filter(({ entry }) => {
        if (entry.resolved_users !== undefined) return false;
        if (entry.policy_departments) return false;
        if (!entry.department_id && !entry.role_id) return false;
        const key = `${entry.department_id ?? ""}-${entry.role_id ?? ""}`;
        return !resolvingKeysRef.current.has(key);
      });

    if (!pending.length) return;

    pending.forEach(({ entry }) => {
      resolvingKeysRef.current.add(
        `${entry.department_id ?? ""}-${entry.role_id ?? ""}`,
      );
    });

    Promise.all(
      pending.map(({ entry }) =>
        escalationPolicyApi
          .resolveUsers({
            department_id: entry.department_id,
            role_id: entry.role_id,
            excluded_user_ids: entry.excluded_user_ids,
          })
          .then((res) => res.data || [])
          .catch(() => [] as User[]),
      ),
    ).then((resolvedArrays) => {
      // Use valueRef so we always patch the latest value, not the stale
      // snapshot from when the effect started (avoids overwriting concurrent updates).
      onChange(
        valueRef.current.map((entry, idx) => {
          const pi = pending.findIndex((p) => p.idx === idx);
          if (pi === -1) return entry;
          // Only set resolved_users if it's still unresolved (another path
          // may have already set it while the promise was in flight).
          if (entry.resolved_users !== undefined) return entry;
          return { ...entry, resolved_users: resolvedArrays[pi] };
        }),
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const handleAdd = () => {
    if (!draftDeptId && !draftRoleId) return;
    if (forPolicyDepartments) {
      if (
        valueRef.current.some(
          (e) => e.policy_departments && (e.role_id ?? "") === draftRoleId,
        )
      )
        return;
      // people are found per department when the alert is sent
      onChange([
        ...valueRef.current,
        {
          policy_departments: true,
          role_id: draftRoleId || undefined,
          role_name: allRoles.find((r) => r.id === draftRoleId)?.name,
          excluded_user_ids: [],
          resolved_users: [],
        },
      ]);
      setDraftDeptId("");
      setDraftRoleId("");
      return;
    }
    // Prevent adding a target with the same dept+role that already exists
    const alreadyExists = valueRef.current.some(
      (e) =>
        (e.department_id ?? "") === draftDeptId &&
        (e.role_id ?? "") === draftRoleId,
    );
    if (alreadyExists) return;
    resolveMutation.mutate({
      department_id: draftDeptId || undefined,
      role_id: draftRoleId || undefined,
    });
  };

  const handleRemoveEntry = (idx: number) => {
    onChange(value.filter((_, i) => i !== idx));
  };

  const handleExcludeUser = (entryIdx: number, userId: string) => {
    const entry = value[entryIdx];
    const newExcluded = [...entry.excluded_user_ids, userId];

    // Optimistic local update — UI responds immediately
    onChange(
      value.map((e, i) => {
        if (i !== entryIdx) return e;
        return {
          ...e,
          excluded_user_ids: newExcluded,
          resolved_users: e.resolved_users?.filter((u) => u.id !== userId),
        };
      }),
    );

    // Persist to backend when we have both IDs (editing an existing policy)
    if (policyId && entry.id) {
      escalationPolicyApi
        .updateTargetExcludedUsers(policyId, entry.id, newExcluded)
        .catch(() => {
          // Revert the optimistic update on failure
          onChange(
            value.map((e, i) => {
              if (i !== entryIdx) return e;
              return {
                ...e,
                excluded_user_ids: entry.excluded_user_ids,
                resolved_users: [...(e.resolved_users || [])],
              };
            }),
          );
        });
    }
  };

  const userName = (u: User) =>
    u.first_name ? `${u.first_name} ${u.last_name ?? ""}`.trim() : u.username;

  return (
    <div className="space-y-3">
      {/* Existing target entries */}
      {value.map((entry, idx) => (
        <div
          key={idx}
          className="rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.3)] p-3 space-y-2"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-medium text-[hsl(var(--foreground))]">
              <Users className="w-3.5 h-3.5 text-[hsl(var(--muted-foreground))]" />
              <span>
                {[
                  entry.policy_departments
                    ? policyDepartmentsLabel ||
                      t(
                        "escalation.policy.pickDepartmentsFirst",
                        "Pick the departments at the top first",
                      )
                    : entry.department_name,
                  entry.role_name,
                ]
                  .filter(Boolean)
                  .join(" · ") || t("escalation.allUsers", "All Users")}
              </span>
            </div>
            {!disabled && (
              <button
                type="button"
                onClick={() => handleRemoveEntry(idx)}
                className="p-1 rounded hover:bg-[hsl(var(--destructive)/0.1)] text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--destructive))] transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Resolved user chips */}
          {hideUsers ? null : entry.resolved_users === undefined ? (
            <div className="flex items-center gap-1.5 text-xs text-[hsl(var(--muted-foreground))]">
              <Loader2 className="w-3 h-3 animate-spin" />
              {t("common.loading", "Loading users...")}
            </div>
          ) : entry.resolved_users.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {entry.resolved_users.map((u) => (
                <span
                  key={u.id}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-primary/10 text-[hsl(var(--primary))] border border-[hsl(var(--primary)/0.15)]"
                >
                  {userName(u)}
                  {!disabled && (
                    <button
                      type="button"
                      onClick={() => handleExcludeUser(idx, u.id)}
                      className="ml-0.5 hover:text-[hsl(var(--destructive))] transition-colors"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  )}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[hsl(var(--muted-foreground))]">
              {t(
                "escalation.noUsersResolved",
                "No users resolved for this target",
              )}
            </p>
          )}
        </div>
      ))}

      {/* Add new target row */}
      {!disabled && (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            {/* Hierarchical dept picker */}
            <div>
              <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1">
                {t("common.department", "Department")}
              </label>
              <TreeSelect
                data={treeNodes}
                value={draftDeptId}
                onChange={(id) => setDraftDeptId(id)}
                placeholder={t("escalation.selectDept", "Select department...")}
                emptyMessage={t("common.noDepartments", "No departments")}
                maxHeight="220px"
              />
            </div>

            {/* Role — filtered to selected dept, or all system roles when no dept selected */}
            <div>
              <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1">
                {t("common.role", "Role")}
                <span className="ml-1 text-[hsl(var(--muted-foreground))] font-normal">
                  (
                  {rolesLoading
                    ? t("common.loading", "loading...")
                    : `${roleOptions.length} ${t("common.available", "available")}`}
                  )
                </span>
              </label>
              <select
                value={draftRoleId}
                onChange={(e) => setDraftRoleId(e.target.value)}
                disabled={rolesLoading}
                className={cn(
                  "w-full h-9 rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--background))]",
                  "px-3 text-sm text-[hsl(var(--foreground))]",
                  "focus:outline-none focus:ring-2 focus:ring-[hsl(var(--ring))]",
                  "disabled:opacity-50 disabled:cursor-not-allowed",
                )}
              >
                <option value="">{t("common.anyRole", "Any role")}</option>
                {roleOptions.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={handleAdd}
            disabled={
              resolveMutation.isPending ||
              rolesLoading ||
              (!draftDeptId && !draftRoleId)
            }
            className={cn(
              "w-full h-9 rounded-md text-sm font-medium flex items-center justify-center gap-1.5 transition-colors",
              "bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))]",
              "hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed",
            )}
          >
            {resolveMutation.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            {t("escalation.addTarget", "Add Target & Resolve Users")}
          </button>
        </div>
      )}

      {value.length === 0 && disabled && (
        <p className="text-xs text-[hsl(var(--muted-foreground))]">
          {t("escalation.noTargets", "No targets defined")}
        </p>
      )}
    </div>
  );
};

export default TargetPicker;
