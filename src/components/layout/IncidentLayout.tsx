import React, { useState, useRef, useEffect } from "react";
import { BrandLogo } from "@/components/common/BrandLogo";
import {
  Outlet,
  NavLink,
  useNavigate,
  Link,
  useLocation,
} from "react-router-dom";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  ChevronLeft,
  LogOut,
  Home,
  Menu,
  X,
  ChevronDown,
  ChevronRight,
  Sparkles,
  Plus,
  List,
  Circle,
  User,
  UserCheck,
  PenLine,
  Languages,
  FileText,
  Bot,
  FileClock,
} from "lucide-react";
import { useAuthStore } from "../../stores/authStore";
import { useIncidentFilterStore } from "../../stores/incidentFilterStore";
import { authApi } from "../../api/auth";
import { setLoggingOut } from "../../api/client";
import { incidentApi } from "../../api/admin";
import {
  INCIDENT_DRAFT_COUNT_QUERY_KEY,
  incidentDraftApi,
} from "../../api/incidentDrafts";
import i18n, {
  setLanguage,
  getCurrentLanguage,
  supportedLanguages,
} from "../../i18n";
import { SoftphoneButton } from "../sip/SoftphoneButton";
import { useSoftphoneStore } from "../../stores/softphoneStore";
import { usePermissions } from "../../hooks/usePermissions";
import { PERMISSIONS } from "../../constants/permissions";
import ThemeToggle from "../common/ThemeToggle";
import CalendarToggle from "../common/CalendarToggle";
import { CreateRequestModal } from "@/components/requests/CreateRequestModal";
import { NotificationBell } from "../common/NotificationBell";

export const IncidentLayout: React.FC = () => {
  const { t } = useTranslation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [myIncidentsOpen, setMyIncidentsOpen] = useState(false);
  const [isLangOpen, setIsLangOpen] = useState(false);
  const [currentLang, setCurrentLang] = useState(getCurrentLanguage());
  const [createRequestModalOpen, setCreateRequestModalOpen] = useState(false);
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const queryParams = new URLSearchParams(location.search);
  const currentStatus = queryParams.get("status");
  const currentStateId = queryParams.get("current_state_id");
  const isSlaBreached = queryParams.get("sla_breached") === "true";
  const langRef = useRef<HTMLDivElement>(null);
  const { setIsOpen } = useSoftphoneStore();
  const { hasPermission, isSuperAdmin, hasAnyPermission } = usePermissions();

  // The new EPM940 split-view incidents page manages its own gutters —
  // render it full-bleed instead of inside the padded container.
  const isEPM940 =
    window.APP_CONFIG?.CLIENT === "EPM940" ||
    import.meta.env.VITE_CLIENT === "EPM940";
  const isNewIncidentView =
    isEPM940 &&
    (location.pathname === "/incidents" ||
      location.pathname === "/incidents/my-assigned" ||
      location.pathname === "/incidents/my-created");

  const canCreateIncident =
    isSuperAdmin || hasPermission(PERMISSIONS.INCIDENTS_CREATE);
  const canTransitionIncident =
    isSuperAdmin || hasPermission(PERMISSIONS.INCIDENTS_TRANSITION);
  const canViewIncidents =
    isSuperAdmin || hasPermission(PERMISSIONS.INCIDENTS_VIEW);
  const canViewAllIncidents =
    isSuperAdmin ||
    hasPermission(PERMISSIONS.INCIDENTS_VIEW_ALL) ||
    hasPermission(PERMISSIONS.INCIDENTS_VIEW_DEPARTMENT_ONLY);
  const canViewRequests =
    isSuperAdmin || hasPermission(PERMISSIONS.REQUESTS_VIEW);
  const canCreateRequest =
    isSuperAdmin || hasPermission(PERMISSIONS.REQUESTS_CREATE);

  // My Drafts badge: the user's own drafts only.
  const { data: draftCount = 0 } = useQuery({
    queryKey: INCIDENT_DRAFT_COUNT_QUERY_KEY,
    queryFn: incidentDraftApi.count,
    enabled: canCreateIncident,
    refetchInterval: 60_000,
  });

  useEffect(() => {
    const handleInitiateCall = () => {
      setIsOpen(true);
    };

    window.addEventListener("initiate-call", handleInitiateCall);
    return () =>
      window.removeEventListener("initiate-call", handleInitiateCall);
  }, [setIsOpen]);

  const handleLanguageChange = async (langCode: string) => {
    if (langCode === currentLang) {
      setIsLangOpen(false);
      return;
    }
    await setLanguage(langCode);
    setCurrentLang(langCode);
    setIsLangOpen(false);
  };

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (langRef.current && !langRef.current.contains(event.target as Node)) {
        setIsLangOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Fetch incident stats to get statuses. Merges in whatever filter is
  // currently shared across the incident views (All/Assigned to
  // me/Created by me) so the "By Status" counts stay consistent with
  // whichever filter the user last applied, not just permission scoping.
  // The status filter itself is excluded from what's SENT to the API — this
  // sidebar IS the by-status breakdown, so it needs every status's count,
  // not just the one the list happens to be filtered down to. It's still
  // included in the queryKey below (via sharedIncidentFilter) so switching
  // status still forces a fresh fetch instead of silently serving a
  // possibly-stale cached count — a status-only filter change previously
  // left the queryKey unchanged, so React Query never refetched and the
  // sidebar could drift out of sync with the listing page.
  // Global cross-view filtering is a VD2-specific requirement — other
  // clients keep the sidebar counts scoped only by permissions, as before.
  const isVD2Client =
    window.APP_CONFIG?.CLIENT === "VD2" ||
    import.meta.env.VITE_CLIENT === "VD2";
  const sharedIncidentFilter = useIncidentFilterStore((s) => s.filter);
  const sidebarStatsFilter = isVD2Client
    ? { ...sharedIncidentFilter, current_state_id: undefined }
    : {};
  const { data: statsData } = useQuery({
    queryKey: [
      "incidents",
      "stats",
      "incident",
      canViewAllIncidents ? "all" : "assigned",
      isVD2Client ? sharedIncidentFilter : sidebarStatsFilter,
    ],
    queryFn: () =>
      incidentApi.getIncidentStatsV2({
        ...sidebarStatsFilter,
        ...(canViewAllIncidents ? {} : { my_record: user?.id }),
      }),
    // Keep the previous counts on screen while a filter-driven refetch is in
    // flight — without this, `statsData` briefly goes undefined on every
    // queryKey change, and the "By Status" section (gated on
    // workflowStats.length > 0) flashes empty until the new data arrives.
    placeholderData: keepPreviousData,
  });

  // Builds the "By Status" sidebar link target. On VD2, IncidentsPage merges
  // any URL field that's absent from the shared filter store, so this only
  // needs to set the status itself — it always replaces whatever status was
  // previously selected rather than merging with it, while every other
  // active filter (search, classification, priority, etc.) is picked up
  // from the store on arrival. Other clients keep the original bare
  // `?status=name` link.
  const buildStatusLinkTo = (stateId: string, stateName: string) => {
    if (!isVD2Client) {
      return `/incidents?status=${encodeURIComponent(stateName)}`;
    }
    return `/incidents?current_state_id=${encodeURIComponent(stateId)}&page=1`;
  };

  const handleLogout = async () => {
    // Set flag to prevent 401 interceptor from running during logout
    setLoggingOut(true);

    try {
      // Call logout API FIRST while token is still in localStorage
      await authApi.logout();
    } catch {
      // Continue with logout even if API call fails
    } finally {
      // Clear auth state after API call
      logout();
      setLoggingOut(false);
    }

    navigate("/login");
  };
  // Build sidebar items from stats
  // const statusItems = statsData?.data?.by_state
  //   ? Object.entries(statsData.data.by_state).map(([stateName, count]) => ({
  //       name: stateName,
  //       count: count as number,
  //     }))
  //   : [];
  const workflowStats = statsData?.data?.workflow_stats || [];
  const isSingleWorkflow = (workflowStats || []).length === 1;

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Logo Section */}
      <div
        className={`h-[70px] flex items-center ${collapsed ? "justify-center px-2" : "px-5"} border-b border-sidebar-foreground/10`}
      >
        <div className="flex items-center gap-3">
          <BrandLogo className={collapsed ? "h-8 w-auto" : "h-10 w-auto"} />
        </div>
      </div>

      {/* Collapse Button - Desktop */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className={`hidden lg:flex absolute top-[75px] ${collapsed ? "start-[60px]" : "start-[248px]"} z-50 w-6 h-6 bg-sidebar border border-sidebar-foreground/20 rounded-full items-center justify-center text-sidebar-foreground/90 hover:text-sidebar-foreground hover:bg-sidebar-accent transition-all shadow-lg`}
      >
        <ChevronLeft
          className={`w-3.5 h-3.5 transition-transform ${collapsed ? "rotate-180 rtl:rotate-0" : "rtl:-rotate-180"}`}
        />
      </button>

      {/* Navigation */}
      <nav className="flex-1 py-6 px-3 overflow-y-auto">
        {/* Main Actions */}
        {!collapsed && (
          <p className="px-3 mb-3 text-[10px] font-semibold text-sidebar-foreground/75 uppercase tracking-wider">
            {t("sidebar.actions")}
          </p>
        )}
        <div className="space-y-1">
          <NavLink
            to="/incidents"
            end
            onClick={() => setMobileMenuOpen(false)}
            className={({ isActive }) => {
              const isAllIncidentsActive =
                isActive && !currentStatus && !isSlaBreached;
              return `group relative flex items-center ${collapsed ? "justify-center" : ""} px-3 py-2.5 rounded-xl transition-all duration-200 ${
                isAllIncidentsActive
                  ? "bg-linear-to-r rtl:bg-linear-to-l from-primary to-accent text-primary-foreground shadow-lg shadow-primary/20"
                  : "text-sidebar-foreground/90 hover:text-sidebar-foreground hover:bg-sidebar-foreground/10"
              }`;
            }}
          >
            {({ isActive }) => {
              const isAllIncidentsActive =
                isActive && !currentStatus && !isSlaBreached;
              return (
                <>
                  {isAllIncidentsActive && (
                    <div className="absolute start-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary-foreground rounded-e-full" />
                  )}
                  <List size={20} className="flex-shrink-0" />
                  {!collapsed && (
                    <span className="ms-3 font-medium text-sm">
                      {t("sidebar.allIncidents")}
                    </span>
                  )}
                </>
              );
            }}
          </NavLink>

          {canCreateIncident && (
            <NavLink
              to="/incidents/new"
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                `group relative flex items-center ${collapsed ? "justify-center" : ""} px-3 py-2.5 rounded-xl transition-all duration-200 ${
                  isActive
                    ? "bg-linear-to-r rtl:bg-linear-to-l from-primary to-accent text-primary-foreground shadow-lg shadow-primary/20"
                    : "text-sidebar-foreground/90 hover:text-sidebar-foreground hover:bg-sidebar-foreground/10"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <div className="absolute start-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary-foreground rounded-e-full" />
                  )}
                  <Plus size={20} className="flex-shrink-0" />
                  {!collapsed && (
                    <span className="ms-3 font-medium text-sm">
                      {t("sidebar.newIncident")}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          )}

          {canCreateIncident && (
            <NavLink
              to="/incidents/drafts"
              onClick={() => setMobileMenuOpen(false)}
              title={collapsed ? t("drafts.title", "My Drafts") : undefined}
              className={({ isActive }) =>
                `group relative flex items-center ${collapsed ? "justify-center" : ""} px-3 py-2.5 rounded-xl transition-all duration-200 ${
                  isActive
                    ? "bg-linear-to-r rtl:bg-linear-to-l from-primary to-accent text-primary-foreground shadow-lg shadow-primary/20"
                    : "text-sidebar-foreground/90 hover:text-sidebar-foreground hover:bg-sidebar-foreground/10"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <div className="absolute start-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary-foreground rounded-e-full" />
                  )}
                  <span className="relative flex-shrink-0">
                    <FileClock size={20} />
                    {collapsed && draftCount > 0 && (
                      <span className="absolute -top-1.5 -end-1.5 min-w-4 h-4 px-1 rounded-full bg-amber-500 text-[10px] leading-4 text-white text-center">
                        {draftCount > 99 ? "99+" : draftCount}
                      </span>
                    )}
                  </span>
                  {!collapsed && (
                    <>
                      <span className="ms-3 font-medium text-sm flex-1">
                        {t("drafts.title", "My Drafts")}
                      </span>
                      {draftCount > 0 && (
                        <span className="ms-2 min-w-5 px-1.5 py-0.5 rounded-full bg-amber-500 text-[11px] font-semibold leading-none text-white text-center">
                          {draftCount > 99 ? "99+" : draftCount}
                        </span>
                      )}
                    </>
                  )}
                </>
              )}
            </NavLink>
          )}

          {/* My Incidents - Collapsible */}
          {(canTransitionIncident || canCreateIncident) && (
            <div>
              <button
                onClick={() => setMyIncidentsOpen(!myIncidentsOpen)}
                className={`w-full group relative flex items-center ${collapsed ? "justify-center" : ""} px-3 py-2.5 rounded-xl transition-all duration-200 text-sidebar-foreground/90 hover:text-sidebar-foreground hover:bg-sidebar-foreground/10`}
              >
                <User size={20} className="flex-shrink-0" />
                {!collapsed && (
                  <>
                    <span className="ms-3 font-medium text-sm flex-1 text-start">
                      {t("sidebar.myIncidents")}
                    </span>
                    <ChevronRight
                      size={16}
                      className={`transition-transform duration-200 rtl:-rotate-180 ${myIncidentsOpen ? "rotate-90" : ""}`}
                    />
                  </>
                )}
              </button>
              {myIncidentsOpen && !collapsed && (
                <div className="ms-4 mt-1 space-y-1 border-l border-sidebar-foreground/15 pl-2">
                  {canTransitionIncident && (
                    <NavLink
                      to="/incidents/my-assigned"
                      onClick={() => setMobileMenuOpen(false)}
                      className={({ isActive }) =>
                        `group relative flex items-center px-3 py-2 rounded-lg transition-all duration-200 ${
                          isActive
                            ? "bg-linear-to-r rtl:bg-linear-to-l from-primary to-accent text-primary-foreground shadow-lg shadow-primary/20"
                            : "text-sidebar-foreground/90 hover:text-sidebar-foreground hover:bg-sidebar-foreground/10"
                        }`
                      }
                    >
                      <UserCheck size={16} className="flex-shrink-0" />
                      <span className="ms-2 font-medium text-sm">
                        {t("sidebar.assignedToMe")}
                      </span>
                    </NavLink>
                  )}
                  {canCreateIncident && (
                    <NavLink
                      to="/incidents/my-created"
                      onClick={() => setMobileMenuOpen(false)}
                      className={({ isActive }) =>
                        `group relative flex items-center px-3 py-2 rounded-lg transition-all duration-200 ${
                          isActive
                            ? "bg-linear-to-r rtl:bg-linear-to-l from-primary to-accent text-primary-foreground shadow-lg shadow-primary/20"
                            : "text-sidebar-foreground/90 hover:text-sidebar-foreground hover:bg-sidebar-foreground/10"
                        }`
                      }
                    >
                      <PenLine size={16} className="flex-shrink-0" />
                      <span className="ms-2 font-medium text-sm">
                        {t("sidebar.createdByMe")}
                      </span>
                    </NavLink>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Requests */}
          {canViewRequests && (
            <NavLink
              to="/requests"
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                `group relative flex items-center ${collapsed ? "justify-center" : ""} px-3 py-2.5 rounded-xl transition-all duration-200 ${
                  isActive
                    ? "bg-linear-to-r rtl:bg-linear-to-l from-primary to-accent text-primary-foreground shadow-lg shadow-primary/20"
                    : "text-sidebar-foreground/90 hover:text-sidebar-foreground hover:bg-sidebar-foreground/10"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <div className="absolute start-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary-foreground rounded-e-full" />
                  )}
                  <FileText size={20} className="flex-shrink-0" />
                  {!collapsed && (
                    <span className="ms-3 font-medium text-sm">
                      {t("sidebar.requests")}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          )}

          {canCreateRequest && (
            <button
              onClick={() => {
                setCreateRequestModalOpen(true);
                setMobileMenuOpen(false);
              }}
              className={`group relative flex items-center ${collapsed ? "justify-center" : ""} px-3 py-2.5 rounded-xl transition-all duration-200 text-sidebar-foreground/90 hover:text-sidebar-foreground hover:bg-sidebar-foreground/10`}
            >
              <Plus size={20} className="flex-shrink-0" />
              {!collapsed && (
                <span className="ms-3 font-medium text-sm">
                  {t("sidebar.newRequest")}
                </span>
              )}
            </button>
          )}
        </div>

        {/* Status Filters */}
        {canViewIncidents && workflowStats.length > 0 && (
          <>
            {!collapsed && (
              <>
                <div className="my-6 border-t border-sidebar-foreground/10" />
                <p className="px-3 mb-3 text-[10px] font-semibold text-sidebar-foreground/75 uppercase tracking-wider">
                  {t("sidebar.byStatus")}
                </p>
              </>
            )}
            <div className="space-y-1">
              {workflowStats.map((workflow) => (
                <div key={workflow.workflow_id}>
                  {!isSingleWorkflow && (
                    <div className="px-3 mt-3 mb-1 text-xs text-sidebar-foreground/75 uppercase">
                      {workflow.workflow_name}
                    </div>
                  )}

                  {(workflow.by_state_details || []).map((state) => (
                    <NavLink
                      key={state.name}
                      to={buildStatusLinkTo(state.id, state.name)}
                      onClick={() => setMobileMenuOpen(false)}
                      className={({ isActive }) => {
                        const isItemActive = isVD2Client
                          ? currentStateId === state.id
                          : isActive && currentStatus === state.name;
                        return `group flex items-center px-3 py-2.5 text-sidebar-foreground/90 hover:text-sidebar-foreground rounded-xl hover:bg-sidebar-foreground/10 transition-colors ${
                          isItemActive
                            ? "bg-sidebar-foreground/15 text-sidebar-foreground shadow-sm"
                            : ""
                        }`;
                      }}
                    >
                      {({ isActive }) => {
                        const isItemActive = isVD2Client
                          ? currentStateId === state.id
                          : isActive && currentStatus === state.name;
                        return (
                          <>
                            <Circle
                              size={8}
                              className={`flex-shrink-0 fill-current ${
                                isItemActive
                                  ? "text-primary shadow-[0_0_8px_rgba(59,130,246,0.5)]"
                                  : "text-sidebar-foreground/75"
                              }`}
                            />

                            {!collapsed && (
                              <>
                                <span
                                  className={`ms-3 font-medium text-sm flex-1 ${isItemActive ? "text-sidebar-foreground" : ""}`}
                                >
                                  {i18n.language === "ar" && state.name_ar
                                    ? state.name_ar
                                    : state.name}
                                </span>
                                <span
                                  className={`text-xs px-2 py-0.5 rounded-md transition-colors ${
                                    isItemActive
                                      ? "bg-linear-to-r rtl:bg-linear-to-l from-primary to-accent text-primary-foreground shadow-lg shadow-primary/20"
                                      : "bg-sidebar-foreground/15 text-sidebar-foreground"
                                  }`}
                                >
                                  {state.count}
                                </span>
                              </>
                            )}
                          </>
                        );
                      }}
                    </NavLink>
                  ))}
                </div>
              ))}
            </div>
          </>
        )}

        {/* Quick Stats */}
        {canViewIncidents && statsData?.data && !collapsed && (
          <>
            <div className="my-6 border-t border-sidebar-foreground/10" />
            <p className="px-3 mb-3 text-[10px] font-semibold text-sidebar-foreground/75 uppercase tracking-wider">
              {t("sidebar.overview")}
            </p>
            <div className="px-3 space-y-3">
              {canViewAllIncidents ? (
                <NavLink
                  to="/incidents"
                  end
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) => {
                    const isTotalActive =
                      isActive && !currentStatus && !isSlaBreached;
                    return `flex items-center justify-between text-sm hover:bg-sidebar-foreground/10 rounded-lg px-2 py-1.5 -mx-2 transition-colors ${
                      isTotalActive
                        ? "bg-sidebar-foreground/10 text-sidebar-foreground"
                        : ""
                    }`;
                  }}
                >
                  <span
                    className={
                      !currentStatus && !isSlaBreached
                        ? "text-sidebar-foreground"
                        : "text-sidebar-foreground/90"
                    }
                  >
                    {t("sidebar.total")}
                  </span>
                  <span className="text-sidebar-foreground font-semibold">
                    {statsData.data.total || 0}
                  </span>
                </NavLink>
              ) : (
                <div className="flex items-center justify-between text-sm px-2 py-1.5 -mx-2">
                  <span className="text-sidebar-foreground/90">
                    {t("sidebar.total")}
                  </span>
                  <span className="text-sidebar-foreground font-semibold">
                    {statsData.data.total || 0}
                  </span>
                </div>
              )}
              {canViewAllIncidents ? (
                <NavLink
                  to="/incidents?sla_breached=true"
                  end
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) => {
                    const isItemActive = isActive && isSlaBreached;
                    return `flex items-center justify-between text-sm hover:bg-sidebar-foreground/10 rounded-lg px-2 py-1.5 -mx-2 transition-colors ${
                      isItemActive
                        ? "bg-sidebar-foreground/10 text-sidebar-foreground underline underline-offset-4 decoration-rose-500/50"
                        : ""
                    }`;
                  }}
                >
                  <span
                    className={
                      isSlaBreached
                        ? "text-rose-400"
                        : "text-sidebar-foreground/90"
                    }
                  >
                    {t("sidebar.slaBreached")}
                  </span>
                  <span className="text-rose-400 font-semibold">
                    {statsData.data.sla_breached || 0}
                  </span>
                </NavLink>
              ) : (
                <div className="flex items-center justify-between text-sm px-2 py-1.5 -mx-2">
                  <span className="text-sidebar-foreground/90">
                    {t("sidebar.slaBreached")}
                  </span>
                  <span className="text-rose-400 font-semibold">
                    {statsData.data.sla_breached || 0}
                  </span>
                </div>
              )}
            </div>
          </>
        )}

        {!collapsed && (
          <>
            <div className="my-6 border-t border-sidebar-foreground/10" />
            <p className="px-3 mb-3 text-[10px] font-semibold text-sidebar-foreground/75 uppercase tracking-wider">
              {t("sidebar.quickLinks")}
            </p>
          </>
        )}

        {(isSuperAdmin || hasPermission(PERMISSIONS.QUALITY_AUDIT_VIEW)) && (
          <NavLink
            to="/incidents/quality-audit"
            onClick={() => setMobileMenuOpen(false)}
            className={({ isActive }) =>
              `group relative flex items-center ${collapsed ? "justify-center" : ""} px-3 py-2.5 rounded-xl transition-all duration-200 ${
                isActive
                  ? "bg-linear-to-r rtl:bg-linear-to-l from-primary to-accent text-primary-foreground shadow-lg shadow-primary/20"
                  : "text-sidebar-foreground/90 hover:text-sidebar-foreground hover:bg-sidebar-foreground/10"
              }`
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <div className="absolute start-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary-foreground rounded-e-full" />
                )}
                <Bot size={20} className="flex-shrink-0" />
                {!collapsed && (
                  <span className="ms-3 font-medium text-sm">
                    {t("admin.qualityAudit")}
                  </span>
                )}
              </>
            )}
          </NavLink>
        )}

        <NavLink
          to="/dashboard"
          onClick={() => setMobileMenuOpen(false)}
          className={`group flex items-center ${collapsed ? "justify-center" : ""} px-3 py-2.5 text-sidebar-foreground/90 hover:text-sidebar-foreground rounded-xl hover:bg-sidebar-foreground/10 transition-colors`}
        >
          <Home size={20} />
          {!collapsed && (
            <span className="ms-3 font-medium text-sm">
              {t("sidebar.backToHome")}
            </span>
          )}
        </NavLink>
      </nav>

      {/* User Section */}
      <div className="p-3 border-t border-sidebar-foreground/10">
        {collapsed ? (
          <button
            onClick={handleLogout}
            className="flex items-center justify-center w-full p-2.5 text-sidebar-foreground/90 hover:text-rose-400 rounded-xl hover:bg-rose-500/10 transition-colors"
          >
            <LogOut size={20} />
          </button>
        ) : (
          <div className="p-3 bg-gradient-to-br from-sidebar-foreground/10 to-sidebar-foreground/5 rounded-xl border border-sidebar-foreground/10">
            <div className="flex items-center gap-3">
              {user?.avatar ? (
                <img
                  src={user.avatar}
                  alt={user.username}
                  className="w-10 h-10 rounded-xl object-cover ring-2 ring-sidebar-foreground/20"
                />
              ) : (
                <div className="w-10 h-10 rounded-xl bg-linear-to-r from-primary to-accent flex items-center justify-center ring-2 ring-sidebar-foreground/20">
                  <span className="text-primary-foreground text-sm font-bold">
                    {user?.first_name?.[0] || user?.username?.[0] || "U"}
                  </span>
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-sidebar-foreground truncate">
                  {user?.first_name || user?.username}
                </p>
                <p className="text-xs text-sidebar-foreground/90 truncate">
                  {user?.email}
                </p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="mt-3 w-full flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium text-sidebar-foreground/90 hover:text-rose-400 bg-sidebar-foreground/10 hover:bg-rose-500/10 rounded-lg transition-colors"
            >
              <LogOut size={16} />
              {t("sidebar.signOut")}
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-screen">
      {/* Desktop Sidebar */}
      <aside
        className={`${
          collapsed ? "w-[72px]" : "w-[264px]"
        } bg-sidebar transition-all duration-300 flex-col hidden lg:flex relative`}
      >
        <SidebarContent />
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Mobile Sidebar */}
      <aside
        className={`fixed inset-y-0 start-0 w-[264px] bg-sidebar z-50 transform transition-transform duration-300 lg:hidden ${
          mobileMenuOpen
            ? "translate-x-0"
            : "ltr:-translate-x-full rtl:translate-x-full"
        }`}
      >
        <button
          onClick={() => setMobileMenuOpen(false)}
          className="absolute top-4 end-4 p-2 text-sidebar-foreground/90 hover:text-sidebar-foreground"
        >
          <X size={20} />
        </button>
        <SidebarContent />
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="h-[70px] bg-white dark:bg-sidebar border-b border-slate-200/80 dark:border-white/5 flex items-center justify-between px-4 lg:px-8 sticky top-0 z-30 shadow-sm">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="p-2.5 hover:bg-slate-100 rounded-xl lg:hidden transition-colors"
            >
              <Menu className="w-5 h-5 text-slate-600" />
            </button>

            {/* Breadcrumb / Title */}
            <div className="hidden sm:flex items-center gap-2 text-sm">
              <span className="text-slate-400">{t("sidebar.incidents")}</span>
              <span className="text-slate-300">/</span>
              <span className="font-semibold text-muted-foreground">
                {t("sidebar.management")}
              </span>
            </div>
            <h1 className="text-lg font-bold text-slate-800 sm:hidden">
              {t("sidebar.incidents")}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            {/* Search - Commented out for now
            <div className="hidden md:flex items-center">
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder={t('sidebar.searchIncidents')}
                  className="w-64 pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 transition-all placeholder:text-slate-400"
                />
              </div>
            </div>
            */}

            {/* Back to Home */}
            <Link
              to="/"
              className="flex items-center gap-2 px-3 py-2 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-xl transition-colors"
              title={t("sidebar.backToHome")}
            >
              <Home className="w-5 h-5" />
              <span className="hidden md:inline text-sm font-medium">
                {t("sidebar.backToHome")}
              </span>
            </Link>

            <CalendarToggle />

            {/* Language Switcher */}
            <div className="relative" ref={langRef}>
              <button
                onClick={() => setIsLangOpen(!isLangOpen)}
                className="flex items-center gap-1.5 p-2.5 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-xl transition-colors"
                title={t("settings.language")}
              >
                <Languages className="w-5 h-5" />
                <span className="text-xs font-medium uppercase">
                  {currentLang}
                </span>
              </button>

              {isLangOpen && (
                <div className="absolute end-0 mt-2 w-48 bg-white rounded-xl shadow-xl border border-slate-200 py-2 z-50 animate-scale-in origin-top-right">
                  <div className="px-3 py-2 border-b border-slate-100">
                    <p className="text-xs font-medium text-slate-500 uppercase">
                      {t("settings.selectLanguage")}
                    </p>
                  </div>
                  {supportedLanguages.map((lang) => (
                    <button
                      key={lang.code}
                      onClick={() => handleLanguageChange(lang.code)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm transition-colors ${
                        currentLang === lang.code
                          ? "bg-blue-50 text-blue-600"
                          : "text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span className="text-lg">
                        {lang.code === "en" ? "🇺🇸" : "🇸🇦"}
                      </span>
                      <div className="text-start">
                        <p className="font-medium">{lang.nativeName}</p>
                        <p className="text-xs text-slate-500">{lang.name}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Phone/Softphone */}
            {(isSuperAdmin || hasAnyPermission(["dashboard:ccm"])) && (
              <SoftphoneButton />
            )}

            {/* Notifications */}
            <NotificationBell />

            <ThemeToggle />

            {/* Divider */}
            <div className="hidden sm:block w-px h-8 bg-slate-200 dark:bg-muted" />

            {/* User Menu */}
            <div className="relative">
              <button
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                className="flex items-center gap-3 p-1.5 pr-3 hover:bg-slate-50 rounded-xl transition-colors focus:outline-none focus:ring-0 group cursor-pointer"
              >
                {user?.avatar ? (
                  <img
                    src={user.avatar}
                    alt={user.username}
                    className="w-9 h-9 rounded-xl object-cover"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-xl bg-linear-to-r from-primary to-accent flex items-center justify-center">
                    <span className="text-white text-sm font-bold">
                      {user?.first_name?.[0] || user?.username?.[0] || "U"}
                    </span>
                  </div>
                )}
                <div className="hidden sm:block text-start">
                  <p className="text-sm font-semibold group-hover:text-black leading-tight">
                    {user?.first_name || user?.username}
                  </p>
                  <p className="text-xs text-slate-400 leading-tight flex items-center gap-1">
                    {user?.is_super_admin && (
                      <Sparkles className="w-3 h-3 text-amber-500" />
                    )}
                    {user?.is_super_admin
                      ? t("profile.superAdmin")
                      : user?.roles?.[0]?.name || t("sidebar.user")}
                  </p>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 transition-transform ${userMenuOpen ? "rotate-180" : ""}`}
                />
              </button>

              {/* Dropdown */}
              {userMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setUserMenuOpen(false)}
                  />
                  <div className="absolute end-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50 animate-scale-in origin-top-right">
                    <div className="px-4 py-3 border-b border-slate-100">
                      <p className="text-sm font-medium text-slate-700">
                        {user?.email}
                      </p>
                    </div>
                    <div className="py-2">
                      <NavLink
                        to="/dashboard"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-600 hover:bg-slate-50 transition-colors"
                      >
                        <Home className="w-4 h-4" />
                        {t("sidebar.backToHome")}
                      </NavLink>
                    </div>
                    <div className="border-t border-slate-100 pt-2">
                      <button
                        onClick={() => {
                          setUserMenuOpen(false);
                          handleLogout();
                        }}
                        className="flex items-center gap-3 w-full px-4 py-2.5 text-sm text-rose-600 hover:bg-rose-50 transition-colors"
                      >
                        <LogOut className="w-4 h-4" />
                        {t("sidebar.signOut")}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto bg-background">
          <div className={isNewIncidentView ? "p-2 lg:p-4" : "p-4 lg:p-8"}>
            <div className="max-w-7xl mx-auto">
              <Outlet />
            </div>
          </div>
        </main>
      </div>

      {/* Create Request Modal */}
      <CreateRequestModal
        isOpen={createRequestModalOpen}
        onClose={() => setCreateRequestModalOpen(false)}
        onSuccess={(requestId) => {
          setCreateRequestModalOpen(false);
          navigate(`/requests/${requestId}`);
        }}
      />
    </div>
  );
};
