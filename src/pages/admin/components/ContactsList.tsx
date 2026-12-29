import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Search,
  Mail,
  Building2,
  MapPin,
  Phone,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  User as UserIcon,
  Crown,
  X,
  Filter,
  Shield,
  Check,
  Calendar,
  Edit2,
} from "lucide-react";
import { toast } from "sonner";
import {
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  ModalTitle,
} from "../../../components/ui";
import { Button } from "@/ui/button";
import {
  DataTable,
  type DataTableColumn,
} from "../../../components/ui/DataTable";
import { incidentApi, roleApi, userApi } from "../../../api/admin";
import type { Incident, UpdateProfileRequest, User } from "../../../types";
import { cn } from "@/lib/utils";
import CallablePhone from "@/components/common/CallablePhone";
import { useDebounce } from "@/hooks/useDebounce";
import { isSamePhoneNumber } from "@/utils/validations";
import { useCalendarDate } from "@/hooks/useCalendarDate";

interface ContactsListProps {
  variant?: "default" | "call-centre";
}

interface ContactsSavedFilters {
  search?: string;
  roleIds?: string[];
  withIncident?: boolean;
}

const getUserStatus = (userId: string) => {
  const lastChar = userId.charCodeAt(userId.length - 1);
  if (lastChar % 3 === 0) return "online";
  if (lastChar % 3 === 1) return "offline";
  return "in-call";
};

const getStatusColor = (status: string) => {
  switch (status) {
    case "online":
      return "bg-green-500 border-white";
    case "in-call":
      return "bg-red-500 border-white";
    case "offline":
    default:
      return "bg-slate-300 border-white";
  }
};

const generateUserName = (user: User) => {
  return (
    [user.first_name, user.middle_name, user.last_name]
      .filter(Boolean)
      .join(" ") || `${user.first_name ?? ""} ${user.last_name ?? ""}`.trim()
  );
};

const getErrorMessage = (error: unknown, fallback: string) => {
  const apiError = error as {
    response?: { data?: { error?: string; message?: string } };
    message?: string;
  };

  return (
    apiError?.response?.data?.error ||
    apiError?.response?.data?.message ||
    apiError?.message ||
    fallback
  );
};

export const ContactsList: React.FC<ContactsListProps> = ({
  variant = "default",
}) => {
  const { t } = useTranslation();
  const { showDate } = useCalendarDate();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(10);
  const [openContactDetails, setOpenContactDetails] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [contactIncidentPage, setContactIncidentPage] = useState(1);
  const contactIncidentLimit = 20;
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [filterRoleIds, setFilterRoleIds] = useState<string[]>([]);
  const [withIncident, setWithIncident] = useState(false);
  const [editingContact, setEditingContact] = useState<User | null>(null);
  const [editForm, setEditForm] = useState({
    first_name: "",
    middle_name: "",
    last_name: "",
    phone: "",
    alternate_mobile: "",
  });
  const [editError, setEditError] = useState<string | null>(null);
  const [alternateMobileError, setAlternateMobileError] = useState<
    string | null
  >(null);

  const debouncedSearch = useDebounce(search, 600);

  useEffect(() => {
    const state = location.state as {
      openContactSearch?: string;
      reporterId?: string;
    } | null;
    const contactSearch = state?.openContactSearch;
    const reporterId = state?.reporterId;
    if (!contactSearch && !reporterId) return;

    let ignore = false;
    (async () => {
      try {
        if (reporterId) {
          const res = await userApi.getById(reporterId);
          if (!ignore && res.data) {
            setSelectedUser(res.data);
            setOpenContactDetails(true);
            setContactIncidentPage(1);
          }
          return;
        }

        const res = await userApi.list(1, 10, contactSearch);
        const match = res.data?.find((user) => user.phone === contactSearch);
        if (!ignore && match) {
          setSelectedUser(match);
          setOpenContactDetails(true);
          setContactIncidentPage(1);
        } else if (!ignore) {
          // No matching contact — fall back to prefilling the search box.
          setSearch(contactSearch || "");
        }
      } finally {
        if (!ignore) {
          navigate(location.pathname, { replace: true, state: null });
        }
      }
    })();
    return () => {
      ignore = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state]);

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: [
      "admin",
      "users",
      page,
      limit,
      debouncedSearch,
      filterRoleIds,
      withIncident,
    ],
    queryFn: () =>
      userApi.list(
        page,
        limit,
        debouncedSearch,
        filterRoleIds,
        [],
        [],
        [],
        undefined,
        withIncident,
        true,
      ),
  });

  const { data: contactIncidentsData, isLoading: contactIncidentsLoading } =
    useQuery({
      queryKey: [
        "admin",
        "contacts",
        selectedUser?.id,
        contactIncidentPage,
        contactIncidentLimit,
      ],
      queryFn: () =>
        incidentApi.list({
          reporter_id: selectedUser?.id,
          page: contactIncidentPage,
          limit: contactIncidentLimit,
          record_type: "incident",
        }),
      enabled: openContactDetails && Boolean(selectedUser?.id),
    });

  const { data: rolesData } = useQuery({
    queryKey: ["admin", "roles"],
    queryFn: () => roleApi.list(),
  });

  const updateContactMutation = useMutation({
    mutationFn: (data: UpdateProfileRequest) =>
      userApi.update(editingContact!.id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      toast.success(t("users.userUpdatedSuccessfully"));
      setEditingContact(null);
      setEditError(null);
    },
    onError: (error) => {
      setEditError(getErrorMessage(error, t("users.updateFailed")));
    },
  });

  const openEditContact = useCallback((user: User, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingContact(user);
    setEditForm({
      first_name: user.first_name || "",
      middle_name: user.middle_name || "",
      last_name: user.last_name || "",
      phone: user.phone || "",
      alternate_mobile: user.alternate_mobile || "",
    });
    setEditError(null);
    setAlternateMobileError(null);
  }, []);

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setEditError(null);
    // Alternate mobile is optional, but when given it must differ from the phone
    if (isSamePhoneNumber(editForm.alternate_mobile, editForm.phone)) {
      setAlternateMobileError(
        t(
          "users.alternateMobileSameAsPhone",
          "Alternate mobile number must be different from the phone number",
        ),
      );
      return;
    }
    setAlternateMobileError(null);
    updateContactMutation.mutate({
      first_name: editForm.first_name,
      middle_name: editForm.middle_name,
      last_name: editForm.last_name,
      phone: editForm.phone,
      alternate_mobile: editForm.alternate_mobile,
      contact_center: true,
    });
  };

  // Most recently created incident for the selected contact, used to surface
  // where they were last reporting from in the details modal.
  const latestContactIncident = useMemo(() => {
    const list = contactIncidentsData?.data;
    if (!list?.length) return null;
    return [...list].sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    )[0];
  }, [contactIncidentsData]);

  const toggleRoleId = async (id: string) => {
    const wasSelected = filterRoleIds.includes(id);
    const newIds = wasSelected
      ? filterRoleIds.filter((x) => x !== id)
      : [...filterRoleIds, id];
    setFilterRoleIds(newIds);
    setPage(1);
  };

  const activeFilterCount = filterRoleIds.length + (withIncident ? 1 : 0);

  const clearAllFilters = () => {
    setFilterRoleIds([]);
    setWithIncident(false);

    setPage(1);
  };

  // Filters captured by saved views (page / page size are handled by the table).
  const savedFilters = useMemo<ContactsSavedFilters>(() => {
    const f: ContactsSavedFilters = {};
    if (search) f.search = search;
    if (filterRoleIds.length) f.roleIds = filterRoleIds;
    if (withIncident) f.withIncident = true;
    return f;
  }, [search, filterRoleIds, withIncident]);

  const columns = useMemo<DataTableColumn<User>[]>(() => {
    const isCallCentre = variant === "call-centre";
    const cols: DataTableColumn<User>[] = [
      {
        id: "user",
        header: t("users.user"),
        hideable: false,
        accessor: (user) => generateUserName(user),
        exportValue: (user) => generateUserName(user),
        cell: (user) => (
          <div className="flex items-center gap-4">
            <div className="relative">
              {user.avatar ? (
                <img
                  src={user.avatar}
                  alt={user.username}
                  className="w-10 h-10 rounded-xl object-cover ring-2 ring-white shadow-sm"
                />
              ) : (
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center ring-2 ring-white shadow-sm">
                  <span className="text-white text-sm font-bold">
                    {user.first_name?.[0] || user.username[0]}
                  </span>
                </div>
              )}
              {isCallCentre && (
                <div
                  className={`absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full border-2 ${getStatusColor(getUserStatus(user.id))}`}
                />
              )}
            </div>
            <div
              onClick={() => {
                setOpenContactDetails(true);
                setSelectedUser(user);
                setContactIncidentPage(1);
              }}
            >
              <p className="text-sm font-semibold cursor-pointer hover:underline hover:text-primary">
                {generateUserName(user)}
              </p>
              <p className="text-sm text-slate-500 cursor-pointer hover:underline hover:text-primary">
                @{user.username}
              </p>
            </div>
          </div>
        ),
      },
      {
        id: "phone",
        header: t("users.phone"),
        accessor: (user) => user.phone,
        cell: (user) =>
          user.phone ? (
            <CallablePhone
              number={user.phone}
              className="text-sm font-medium"
            />
          ) : (
            <span className="text-sm text-slate-400 italic">
              {t("users.noPhone")}
            </span>
          ),
      },
    ];

    if (isCallCentre) {
      cols.push({
        id: "extension",
        header: t("users.extension"),
        accessor: (user) => (user as any).extension,
        cell: (user) =>
          (user as any).extension ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold bg-primary/10 text-primary rounded-lg border border-violet-200">
              <Phone className="w-3 h-3" />
              Ext.{" "}
              <CallablePhone
                number={(user as any).extension}
                showIcon={false}
              />
            </span>
          ) : (
            <span className="text-sm text-slate-400">—</span>
          ),
      });
    }

    cols.push(
      {
        id: "email",
        header: t("users.email"),
        accessor: (user) => user.email,
        cell: (user) => (
          <div className="flex items-center gap-2">
            <Mail className="w-4 h-4 text-slate-400" />
            <span className="text-sm text-muted-foreground truncate max-w-[200px]">
              {user.email}
            </span>
          </div>
        ),
      },
      {
        id: "department",
        header: t("users.department"),
        accessor: (user) =>
          user.departments && user.departments.length > 0
            ? user.departments.map((d) => d.name).join(", ")
            : user.department?.name,
        cell: (user) => (
          <div className="flex flex-wrap gap-1.5">
            {user.departments && user.departments.length > 0 ? (
              <>
                {user.departments.slice(0, 2).map((dept) => (
                  <span
                    key={dept.id}
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-primary/5 text-primary rounded-lg border border-primary/50"
                  >
                    <Building2 className="w-3 h-3" />
                    {dept.name}
                  </span>
                ))}
                {user.departments.length > 2 && (
                  <span className="px-2 py-1 text-xs font-medium bg-slate-100 text-slate-600 rounded-lg">
                    +{user.departments.length - 2}
                  </span>
                )}
              </>
            ) : user.department ? (
              <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-blue-50 text-blue-700 rounded-lg border border-blue-100">
                <Building2 className="w-3 h-3" />
                {user.department.name}
              </span>
            ) : (
              <span className="text-sm text-slate-400">—</span>
            )}
          </div>
        ),
      },
    );

    if (!isCallCentre) {
      cols.push({
        id: "location",
        header: t("users.location"),
        accessor: (user) =>
          user.locations && user.locations.length > 0
            ? user.locations.map((l) => l.name).join(", ")
            : user.location?.name,
        cell: (user) => (
          <div className="flex flex-wrap gap-1.5">
            {user.locations && user.locations.length > 0 ? (
              <>
                {user.locations.slice(0, 2).map((loc) => (
                  <span
                    key={loc.id}
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-100"
                  >
                    <MapPin className="w-3 h-3" />
                    {loc.name}
                  </span>
                ))}
                {user.locations.length > 2 && (
                  <span className="px-2 py-1 text-xs font-medium bg-slate-100 text-slate-600 rounded-lg">
                    +{user.locations.length - 2}
                  </span>
                )}
              </>
            ) : user.location ? (
              <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-100">
                <MapPin className="w-3 h-3" />
                {user.location.name}
              </span>
            ) : (
              <span className="text-sm text-slate-400">—</span>
            )}
          </div>
        ),
      });
    }

    cols.push({
      id: "actions",
      header: t("users.actions"),
      hideable: false,
      exportable: false,
      align: "center",
      cell: (user) => (
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={(e) => openEditContact(user, e)}
            className="p-2 text-slate-500 hover:text-primary hover:bg-primary/10 rounded-xl transition-colors"
            title={t("common.edit", "Edit")}
          >
            <Edit2 className="w-4 h-4" />
          </button>
          {isCallCentre && (
            <button
              onClick={() => {
                const extension = (user as any).extension || user.phone;
                if (extension) {
                  window.dispatchEvent(
                    new CustomEvent("initiate-call", {
                      detail: { number: extension },
                    }),
                  );
                }
              }}
              disabled={!(user as any).extension && !user.phone}
              className="p-2 text-primary hover:bg-primary/10 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-2"
              title={
                (user as any).extension
                  ? `Call ext. ${(user as any).extension}`
                  : user.phone
                    ? `Call ${user.phone}`
                    : "No extension"
              }
            >
              <Phone className="w-4 h-4" />
              {(user as any).extension && (
                <span className="text-xs font-medium">
                  Ext. {(user as any).extension}
                </span>
              )}
            </button>
          )}
        </div>
      ),
    });

    return cols;
  }, [t, variant, openEditContact]);

  if (error) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-12 shadow-sm">
        <div className="flex flex-col items-center justify-center">
          <div className="text-rose-500 mb-4">
            <UserIcon className="w-12 h-12" />
          </div>
          <h3 className="text-lg font-semibold text-slate-900 mb-2">
            {t("users.failedToLoad")}
          </h3>
          <Button
            size="xl"
            onClick={() => refetch()}
            icon={<RefreshCw className="w-4 h-4" />}
          >
            {t("common.tryAgain")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] shadow-sm">
        <div className="p-4 flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-[hsl(var(--muted-foreground))] w-5 h-5" />
            <input
              type="text"
              placeholder={t("callCentre.searchPlaceholder")}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full pl-12 pr-4 py-3 bg-[hsl(var(--muted)/0.5)] border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] focus:bg-[hsl(var(--background))] transition-all text-sm text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))]"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsFilterOpen((v) => !v)}
              className={cn(
                "inline-flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-lg border transition-all",
                isFilterOpen || activeFilterCount > 0
                  ? "bg-[hsl(var(--primary)/0.1)] border-[hsl(var(--primary)/0.3)] text-[hsl(var(--primary))]"
                  : "bg-transparent border-[hsl(var(--border))] text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))]",
              )}
            >
              <Filter className="w-4 h-4" />
              {t("common.filter")}
              {activeFilterCount > 0 && (
                <span className="flex items-center justify-center w-5 h-5 text-xs font-bold bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))] rounded-full">
                  {activeFilterCount}
                </span>
              )}
            </button>
            {activeFilterCount > 0 && (
              <button
                onClick={clearAllFilters}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-[hsl(var(--destructive))] hover:bg-[hsl(var(--destructive)/0.1)] rounded-lg border border-transparent transition-all"
              >
                <X className="w-3.5 h-3.5" />
                {t("common.clear")}
              </button>
            )}
            <Button
              className="text-muted-foreground"
              variant="ghost"
              size="lg"
              onClick={() => refetch()}
              loading={isFetching}
              icon={!isFetching ? <RefreshCw className="w-4 h-4" /> : undefined}
            >
              {t("common.refresh")}
            </Button>
          </div>
        </div>

        {/* Filter Panel */}
        {isFilterOpen && (
          <div className="border-t border-[hsl(var(--border))] p-5 space-y-5">
            {/* Roles — flat chips */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5" /> {t("users.roles")}
                  {filterRoleIds.length > 0 && (
                    <span className="ml-1 px-1.5 py-0.5 text-xs font-bold bg-[hsl(var(--primary)/0.1)] text-[hsl(var(--primary))] rounded">
                      {filterRoleIds.length}
                    </span>
                  )}
                </p>
                {filterRoleIds.length > 0 && (
                  <button
                    onClick={() => {
                      setFilterRoleIds([]);
                      setPage(1);
                    }}
                    className="text-xs text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] transition-colors"
                  >
                    {t("common.clear")}
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {rolesData?.data?.map((role: any) => (
                  <button
                    key={role.id}
                    onClick={() => toggleRoleId(role.id)}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-medium transition-all border",
                      filterRoleIds.includes(role.id)
                        ? "bg-[hsl(var(--primary)/0.1)] text-[hsl(var(--primary))] border-[hsl(var(--primary)/0.3)]"
                        : "bg-[hsl(var(--muted)/0.5)] text-[hsl(var(--foreground))] border-[hsl(var(--border))] hover:bg-[hsl(var(--muted))]",
                    )}
                  >
                    {filterRoleIds.includes(role.id) && (
                      <Check className="inline w-3 h-3 mr-1" />
                    )}
                    {role.is_department_manager && (
                      <Crown className="inline w-3 h-3 mr-1 text-indigo-500" />
                    )}
                    {role.name}
                  </button>
                ))}
                {!rolesData?.data?.length && (
                  <span className="text-xs text-[hsl(var(--muted-foreground))]">
                    {t("users.noRolesAvailable")}
                  </span>
                )}
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm text-[hsl(var(--foreground))] cursor-pointer">
              <input
                type="checkbox"
                checked={withIncident}
                onChange={(e) => {
                  setWithIncident(e.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 rounded border-[hsl(var(--border))] text-[hsl(var(--primary))] focus:ring-[hsl(var(--primary))]"
              />
              {t(
                "callCentre.contactsWithIncidents",
                "Contacts with Incident(s)",
              )}
            </label>
          </div>
        )}
      </div>

      {/* Users Table */}
      <DataTable<User, ContactsSavedFilters>
        data={data?.data}
        columns={columns}
        isLoading={isLoading}
        isFetching={isFetching}
        caption={t("users.users")}
        pagination={{
          page,
          pageSize: limit,
          totalItems: data?.total_items ?? 0,
          onPageChange: setPage,
          onPageSizeChange: (size) => {
            setLimit(size);
            setPage(1);
          },
          pageSizeOptions: [10, 20, 50, 100],
        }}
        savedViews={{
          storageKey: "contacts.savedViews",
          filters: savedFilters,
          onApplyFilters: (f) => {
            setSearch(f?.search ?? "");
            setFilterRoleIds(f?.roleIds ?? []);
            setWithIncident(Boolean(f?.withIncident));
            setPage(1);
          },
        }}
        emptyState={{ title: t("users.noUsersFound") }}
      />
      {/* contact details */}
      <Modal
        size="4xl"
        isOpen={openContactDetails}
        onOpenChange={setOpenContactDetails}
        onClose={() => setOpenContactDetails(false)}
      >
        <ModalHeader>
          <ModalTitle>
            {[
              selectedUser?.first_name,
              selectedUser?.middle_name,
              selectedUser?.last_name,
            ]
              .filter(Boolean)
              .join(" ") || selectedUser?.username}
          </ModalTitle>
          <p className="mt-1 text-sm text-[hsl(var(--muted-foreground))]">
            {t("users.contactDetails", "Contact Details")}
          </p>
        </ModalHeader>
        <ModalBody className="max-h-[70vh] space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-lg border border-[hsl(var(--border))] p-4">
            <div>
              <span className="text-xs text-muted-foreground">
                {t("users.firstName")}
              </span>
              <p className="font-medium">{selectedUser?.first_name || "-"}</p>
            </div>
            {selectedUser?.middle_name && (
              <div>
                <span className="text-xs text-muted-foreground">
                  {t("users.middleName", "Middle Name")}
                </span>
                <p className="font-medium">
                  {selectedUser?.middle_name || "-"}
                </p>
              </div>
            )}
            <div>
              <span className="text-xs text-muted-foreground">
                {t("users.lastName")}
              </span>
              <p className="font-medium">{selectedUser?.last_name || "-"}</p>
            </div>
            <div>
              <span className="text-xs text-muted-foreground">
                {t("users.email")}
              </span>
              <p className="font-medium break-words">
                {selectedUser?.email || "-"}
              </p>
            </div>
            <div>
              <span className="text-xs text-muted-foreground">
                {t("users.phone")}
              </span>
              <p className="font-medium">
                {selectedUser?.phone || t("users.noPhone")}
              </p>
            </div>
            {selectedUser?.alternate_mobile && (
              <div>
                <span className="text-xs text-muted-foreground">
                  {t("users.alternateMobile", "Alternate Mobile Number")}
                </span>
                <p className="font-medium">
                  {selectedUser?.alternate_mobile ||
                    t("users.noAlternateMobile")}
                </p>
              </div>
            )}
            <div>
              <span className="text-xs text-muted-foreground">
                {t("users.location", "Latest Incident Location")}
              </span>
              <p className="font-medium">
                {contactIncidentsLoading
                  ? t("common.loading", "Loading...")
                  : latestContactIncident?.location?.name ||
                    latestContactIncident?.address ||
                    "-"}
              </p>
            </div>
          </div>
          <div>
            <h4 className="text-base font-semibold mb-3">
              {t("common.incidents", "Associated Incidents")}
            </h4>
            {contactIncidentsLoading ? (
              <p className="text-sm text-muted-foreground">
                {t("common.loading", "Loading...")}
              </p>
            ) : contactIncidentsData?.data?.length ? (
              <div className="space-y-2">
                {contactIncidentsData.data.map((incident: Incident) => (
                  <button
                    type="button"
                    key={incident.id}
                    onClick={() => navigate(`/incidents/${incident.id}`)}
                    className="w-full text-start rounded-lg border border-[hsl(var(--border))] p-3 hover:bg-[hsl(var(--muted)/0.5)] transition-colors"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-medium">
                        {incident.incident_number}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-[hsl(var(--primary)/0.1)] px-2 py-0.5 text-xs font-medium text-[hsl(var(--primary))]">
                          {incident.current_state?.name ||
                            t("common.unknown", "Unknown")}
                        </span>
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {showDate(
                            new Date(incident.created_at).toLocaleDateString(
                              undefined,
                              { calendar: "gregory" },
                            ),
                            incident.created_at,
                          )}
                        </span>
                      </div>
                    </div>
                    <p className="text-sm mt-1 truncate">{incident.title}</p>
                  </button>
                ))}
                {contactIncidentsData.total_pages > 1 && (
                  <div className="flex items-center justify-between pt-3">
                    <span className="text-xs text-muted-foreground">
                      {t("common.page", "Page")} {contactIncidentPage}{" "}
                      {t("common.of", "of")} {contactIncidentsData.total_pages}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setContactIncidentPage((page) =>
                            Math.max(1, page - 1),
                          )
                        }
                        disabled={
                          contactIncidentPage === 1 || contactIncidentsLoading
                        }
                        className="p-1.5 rounded-md border border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--muted))] disabled:opacity-40 disabled:cursor-not-allowed"
                        aria-label={t("common.previous", "Previous")}
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setContactIncidentPage((page) =>
                            Math.min(
                              contactIncidentsData.total_pages,
                              page + 1,
                            ),
                          )
                        }
                        disabled={
                          contactIncidentPage ===
                            contactIncidentsData.total_pages ||
                          contactIncidentsLoading
                        }
                        className="p-1.5 rounded-md border border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--muted))] disabled:opacity-40 disabled:cursor-not-allowed"
                        aria-label={t("common.next", "Next")}
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {t("common.noActiveIncidents", "No associated incidents found")}
              </p>
            )}
          </div>
        </ModalBody>
      </Modal>

      {/* Edit users */}
      <Modal
        size="lg"
        isOpen={Boolean(editingContact)}
        onOpenChange={(open) => {
          if (!open) {
            setEditingContact(null);
            setEditError(null);
          }
        }}
        onClose={() => {
          setEditingContact(null);
          setEditError(null);
        }}
      >
        <ModalHeader>
          <ModalTitle>{t("users.editContact", "Edit Contact")}</ModalTitle>
        </ModalHeader>
        <form onSubmit={handleEditSubmit}>
          <ModalBody className="space-y-4">
            {editError && (
              <div className="flex items-start gap-2 rounded-lg border border-[hsl(var(--destructive)/0.3)] bg-[hsl(var(--destructive)/0.1)] p-3 text-sm text-[hsl(var(--destructive))]">
                <X className="mt-0.5 w-4 h-4 shrink-0" />
                <span>{editError}</span>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                  {t("users.firstName")}
                </label>
                <input
                  type="text"
                  value={editForm.first_name}
                  onChange={(e) =>
                    setEditForm({ ...editForm, first_name: e.target.value })
                  }
                  className="w-full px-3 py-2 bg-[hsl(var(--muted)/0.5)] border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] focus:bg-[hsl(var(--background))] transition-all text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                  {t("users.middleName", "Middle Name")}
                </label>
                <input
                  type="text"
                  value={editForm.middle_name}
                  onChange={(e) =>
                    setEditForm({ ...editForm, middle_name: e.target.value })
                  }
                  className="w-full px-3 py-2 bg-[hsl(var(--muted)/0.5)] border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] focus:bg-[hsl(var(--background))] transition-all text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                  {t("users.lastName")}
                </label>
                <input
                  type="text"
                  value={editForm.last_name}
                  onChange={(e) =>
                    setEditForm({ ...editForm, last_name: e.target.value })
                  }
                  className="w-full px-3 py-2 bg-[hsl(var(--muted)/0.5)] border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] focus:bg-[hsl(var(--background))] transition-all text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                  {t("users.phone")}
                </label>
                <input
                  type="text"
                  value={editForm.phone}
                  onChange={(e) => {
                    setEditForm({ ...editForm, phone: e.target.value });
                    setAlternateMobileError(null);
                  }}
                  className="w-full px-3 py-2 bg-[hsl(var(--muted)/0.5)] border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] focus:bg-[hsl(var(--background))] transition-all text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                  {`${t("users.alternateMobile", "Alternate Mobile Number")} (${t("incidents.optional", "optional")})`}
                </label>
                <input
                  type="text"
                  value={editForm.alternate_mobile}
                  onChange={(e) => {
                    setEditForm({
                      ...editForm,
                      alternate_mobile: e.target.value,
                    });
                    setAlternateMobileError(null);
                  }}
                  className={cn(
                    "w-full px-3 py-2 bg-[hsl(var(--muted)/0.5)] border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] focus:bg-[hsl(var(--background))] transition-all text-sm",
                    alternateMobileError &&
                      "border-[hsl(var(--destructive))] focus:border-[hsl(var(--destructive))] focus:ring-[hsl(var(--destructive)/0.2)]",
                  )}
                />
                {alternateMobileError && (
                  <p className="mt-1.5 text-xs text-[hsl(var(--destructive))]">
                    {alternateMobileError}
                  </p>
                )}
              </div>
            </div>
          </ModalBody>
          <ModalFooter>
            <Button
              size="xl"
              type="button"
              variant="outline"
              onClick={() => setEditingContact(null)}
            >
              {t("common.cancel")}
            </Button>
            <Button
              size="xl"
              type="submit"
              loading={updateContactMutation.isPending}
            >
              {t("common.save")}
            </Button>
          </ModalFooter>
        </form>
      </Modal>
    </div>
  );
};
