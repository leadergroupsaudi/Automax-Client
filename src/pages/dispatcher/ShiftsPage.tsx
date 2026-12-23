import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Clock } from "lucide-react";
import { toast } from "sonner";
import { shiftApi, type Shift } from "../../api/dispatcher";
import { departmentApi } from "../../api/admin";
import { TreeSelect } from "../../components/ui";
import { ConfirmationModal } from "../../components/common/ConfirmationModal";
import { apiErrorMessage } from "./apiError";
import {
  TableShell,
  Th,
  RowActions,
  StatusBadge,
  cell,
  rowCls,
} from "./UnitManagementPage";

const PAGE_SIZE = 10;

const clockLabel = (value: string) => (value ?? "").slice(0, 5);

const nameIndex = (
  nodes: { id: string; name: string; children?: unknown[] }[] = [],
  out = new Map<string, string>(),
) => {
  nodes.forEach((node) => {
    out.set(node.id, node.name);
    if (node.children?.length)
      nameIndex(
        node.children as { id: string; name: string; children?: unknown[] }[],
        out,
      );
  });
  return out;
};

type DeptNode = {
  id: string;
  name: string;
  name_ar?: string;
  children?: DeptNode[];
};

const departmentsToTreeNodes = (data: DeptNode[] = []): DeptNode[] =>
  data.map((n) => ({
    id: n.id,
    name: n.name,
    name_ar: n.name_ar,
    children: n.children ? departmentsToTreeNodes(n.children) : undefined,
  }));

export const ShiftsPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [fDepartment, setFDepartment] = useState("");
  const [fStatus, setFStatus] = useState("");
  const [deleting, setDeleting] = useState<Shift | null>(null);

  const {
    data: shifts = [],
    isLoading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ["dispatcher", "shifts"],
    queryFn: shiftApi.list,
  });
  const { data: departmentsData } = useQuery({
    queryKey: ["admin", "departments", "tree"],
    queryFn: () => departmentApi.getTree(),
  });
  const departmentsById = useMemo(
    () => nameIndex(departmentsData?.data ?? []),
    [departmentsData?.data],
  );
  const departmentsTree = useMemo(
    () => departmentsToTreeNodes(departmentsData?.data ?? []),
    [departmentsData?.data],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return shifts.filter((shift) => {
      if (fDepartment && shift.department_id !== fDepartment) return false;
      if (fStatus === "active" && !shift.is_active) return false;
      if (fStatus === "inactive" && shift.is_active) return false;
      if (!q) return true;
      const department = departmentsById.get(shift.department_id) ?? "";
      return (
        shift.name.toLowerCase().includes(q) ||
        department.toLowerCase().includes(q) ||
        shift.days_of_week.toLowerCase().includes(q)
      );
    });
  }, [shifts, search, fDepartment, fStatus, departmentsById]);

  const total = filtered.length;
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const activeFilterCount = (fDepartment ? 1 : 0) + (fStatus ? 1 : 0);
  const clearFilters = () => {
    setFDepartment("");
    setFStatus("");
    setPage(1);
  };

  const deleteMutation = useMutation({
    mutationFn: (id: string) => shiftApi.remove(id),
    onSuccess: () => {
      setDeleting(null);
      toast.success(t("unitManagement.deleted", "Deleted successfully"));
      queryClient.invalidateQueries({ queryKey: ["dispatcher", "shifts"] });
    },
    onError: (error) => {
      setDeleting(null);
      toast.error(
        apiErrorMessage(
          error,
          t(
            "unitManagement.shiftDeleteFailed",
            "Could not delete this shift. A unit may still use it.",
          ),
        ),
      );
    },
  });

  return (
    <>
      <TableShell
        entity="UNITS"
        icon={Clock}
        title={t("sidebar.shifts", "Shifts")}
        subtitle={t(
          "unitManagement.shiftsSubtitle",
          "Create the shifts that units can assign to drivers",
        )}
        addLabel={t("unitManagement.addShift", "Add Shift")}
        onAdd={() => navigate("/unit-management/shifts/new")}
        isLoading={isLoading}
        isFetching={isFetching}
        onRefresh={() => refetch()}
        total={total}
        page={page}
        onPageChange={setPage}
        search={search}
        onSearch={(v) => {
          setSearch(v);
          setPage(1);
        }}
        activeFilterCount={activeFilterCount}
        onClearFilters={clearFilters}
        filterPanel={
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <TreeSelect
              label={t("unitManagement.department", "Department")}
              data={departmentsTree}
              value={fDepartment}
              onChange={(v) => {
                setFDepartment(v);
                setPage(1);
              }}
              placeholder={t("common.all", "All")}
            />
            <div>
              <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-1.5">
                {t("unitManagement.status", "Status")}
              </label>
              <select
                value={fStatus}
                onChange={(e) => {
                  setFStatus(e.target.value);
                  setPage(1);
                }}
                className="w-full px-4 py-2.5 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))]"
              >
                <option value="">{t("common.all", "All")}</option>
                <option value="active">
                  {t("unitManagement.active", "Active")}
                </option>
                <option value="inactive">
                  {t("unitManagement.inactive", "Inactive")}
                </option>
              </select>
            </div>
          </div>
        }
        head={
          <>
            <Th>{t("unitManagement.shiftName", "Shift")}</Th>
            <Th>{t("unitManagement.department", "Department")}</Th>
            <Th>{t("unitManagement.shiftTime", "Time")}</Th>
            <Th>{t("unitManagement.shiftDays", "Days")}</Th>
            <Th>{t("unitManagement.status", "Status")}</Th>
            <Th actions>{t("common.actions", "Actions")}</Th>
          </>
        }
      >
        {rows.map((shift) => (
          <tr key={shift.id} className={rowCls}>
            <td className={`${cell} font-semibold`}>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-[hsl(var(--primary)/0.1)] flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4 text-[hsl(var(--primary))]" />
                </div>
                {shift.name}
              </div>
            </td>
            <td className={cell}>
              {departmentsById.get(shift.department_id) ?? "—"}
            </td>
            <td className={`${cell} tabular-nums`}>
              {clockLabel(shift.start_time)}–{clockLabel(shift.end_time)}
            </td>
            <td className={cell}>{shift.days_of_week}</td>
            <td className="px-6 py-4">
              <StatusBadge active={shift.is_active} />
            </td>
            <RowActions
              entity="UNITS"
              id={shift.id}
              onEdit={() =>
                navigate(`/unit-management/shifts/${shift.id}/edit`)
              }
              onDelete={() => setDeleting(shift)}
            />
          </tr>
        ))}
      </TableShell>

      <ConfirmationModal
        isOpen={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
        title={t("unitManagement.deleteShift", "Delete Shift")}
        message={t(
          "unitManagement.deleteShiftMessage",
          "Are you sure you want to delete this shift?",
        )}
        confirmText={t("common.delete", "Delete")}
        cancelText={t("common.cancel", "Cancel")}
        isLoading={deleteMutation.isPending}
      />
    </>
  );
};
