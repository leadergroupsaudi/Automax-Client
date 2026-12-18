import React, { useState, useRef, useEffect } from "react";
import { BrandLogo } from "@/components/common/BrandLogo";
import {
  Outlet,
  NavLink,
  Navigate,
  useNavigate,
  useLocation,
  Link,
  useSearchParams,
} from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ChevronLeft,
  LogOut,
  Home,
  Menu,
  X,
  ChevronDown,
  Sparkles,
  Target,
  UserCircle,
  CheckCheck,
  FileText,
  FolderOpen,
  FileSpreadsheet,
  BarChart3,
  GitBranch,
  ClipboardCheck,
  Languages,
  Database,
  BookOpen,
  Crosshair,
  TrendingUp,
  Layers,
  Gauge,
  ListTree,
} from "lucide-react";
import { useAuthStore } from "../../stores/authStore";
import { authApi } from "../../api/auth";
import { setLoggingOut } from "../../api/client";
import {
  setLanguage,
  getCurrentLanguage,
  supportedLanguages,
} from "../../i18n";
import { usePermissions } from "../../hooks/usePermissions";
import { PERMISSIONS } from "../../constants/permissions";
import ThemeToggle from "../common/ThemeToggle";
import CalendarToggle from "../common/CalendarToggle";
import { ModuleNavLink } from "../common/ModuleLink";
import { isHiddenModulePath } from "../../constants/hiddenModules";
import { NotificationBell } from "../common/NotificationBell";
import { SoftphoneButton } from "../sip/SoftphoneButton";

export const GoalLayout: React.FC = () => {
  const { t } = useTranslation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [isLangOpen, setIsLangOpen] = useState(false);
  const [currentLang, setCurrentLang] = useState(getCurrentLanguage());
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const currentTab = searchParams.get("tab") || "";
  const isActiveMasterData = (tab: string) => {
    const onMasterData = location.pathname === "/goals/kpi/master-data";
    return onMasterData && currentTab === tab;
  };
  const langRef = useRef<HTMLDivElement>(null);
  const { hasPermission, isSuperAdmin, hasAnyPermission } = usePermissions();
  const canApprove = isSuperAdmin || hasPermission(PERMISSIONS.GOALS_APPROVE);
  const canManageReviews = canApprove;
  const canAdminGoals = isSuperAdmin || hasPermission(PERMISSIONS.GOALS_DELETE);

  const handleLanguageChange = async (langCode: string) => {
    if (langCode === currentLang) {
      setIsLangOpen(false);
      return;
    }
    await setLanguage(langCode);
    setCurrentLang(langCode);
    setIsLangOpen(false);
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (langRef.current && !langRef.current.contains(event.target as Node)) {
        setIsLangOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = async () => {
    setLoggingOut(true);
    logout();
    try {
      await authApi.logout();
    } catch {
      // Continue with logout even if API call fails
    } finally {
      setLoggingOut(false);
    }
    navigate("/login");
  };

  const navLinkClass = (isActive: boolean) =>
    `group relative flex items-center ${collapsed ? "justify-center" : ""} px-3 py-2.5 rounded-xl transition-all duration-200 ${
      isActive
        ? "bg-gradient-to-r from-primary to-accent text-white shadow-lg shadow-blue-500/20"
        : "text-slate-400 hover:text-white hover:bg-white/5"
    }`;

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div
        className={`h-[70px] flex items-center ${collapsed ? "justify-center px-2" : "px-5"} border-b border-sidebar-foreground/10`}
      >
        <div className="flex items-center gap-3">
          <BrandLogo className={collapsed ? "h-8 w-auto" : "h-10 w-auto"} />
        </div>
      </div>

      {/* Collapse Button */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className={`hidden lg:flex absolute top-[75px] ${collapsed ? "start-[60px]" : "start-[248px]"} z-50 w-6 h-6 bg-sidebar border border-sidebar-foreground/20 rounded-full items-center justify-center text-sidebar-foreground/90 hover:text-sidebar-foreground hover:bg-sidebar-accent transition-all shadow-lg`}
      >
        <ChevronLeft
          className={`w-3.5 h-3.5 transition-transform ${collapsed ? "rotate-180 rtl:rotate-180" : "rtl:-rotate-180"}`}
        />
      </button>

      {/* Navigation */}
      <nav className="flex-1 py-6 px-3">
        {!collapsed && (
          <p className="px-3 mb-3 text-[10px] font-semibold text-sidebar-foreground/75 uppercase tracking-wider">
            {t("goals.goalManagement")}
          </p>
        )}

        <div className="space-y-1">
          {/* My Goals — owner or collaborator scope */}
          <NavLink
            to="/goals/mine"
            onClick={() => setMobileMenuOpen(false)}
            className={({ isActive }) => navLinkClass(isActive)}
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <div className="absolute start-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary-foreground rounded-e-full" />
                )}
                <UserCircle size={20} className="flex-shrink-0" />
                {!collapsed && (
                  <span className="ms-3 font-medium text-sm">
                    {t("goals.myGoalsTitle")}
                  </span>
                )}
              </>
            )}
          </NavLink>

          {/* All Goals */}
          <NavLink
            to="/goals"
            end
            onClick={() => setMobileMenuOpen(false)}
            className={({ isActive }) => navLinkClass(isActive)}
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <div className="absolute start-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary-foreground rounded-e-full" />
                )}
                <Target size={20} className="flex-shrink-0" />
                {!collapsed && (
                  <span className="ms-3 font-medium text-sm">
                    {t("goals.allGoals")}
                  </span>
                )}
              </>
            )}
          </NavLink>

          {/* Analytics */}
          <NavLink
            to="/goals/analytics"
            onClick={() => setMobileMenuOpen(false)}
            className={({ isActive }) => navLinkClass(isActive)}
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <div className="absolute start-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary-foreground rounded-e-full" />
                )}
                <BarChart3 size={20} className="flex-shrink-0" />
                {!collapsed && (
                  <span className="ms-3 font-medium text-sm">
                    {t("goals.analytics.title")}
                  </span>
                )}
              </>
            )}
          </NavLink>

          {/* OKR Alignment */}
          <ModuleNavLink
            to="/goals/okr-alignment"
            onClick={() => setMobileMenuOpen(false)}
            className={({ isActive }) => navLinkClass(isActive)}
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <div className="absolute start-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary-foreground rounded-e-full" />
                )}
                <GitBranch size={20} className="flex-shrink-0" />
                {!collapsed && (
                  <span className="ms-3 font-medium text-sm">
                    {t("goals.okr.title")}
                  </span>
                )}
              </>
            )}
          </ModuleNavLink>

          {/* Reviews — review cycle administration, gated to approvers/admins */}
          {canManageReviews && (
            <ModuleNavLink
              to="/goals/reviews"
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) => navLinkClass(isActive)}
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <div className="absolute start-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary-foreground rounded-e-full" />
                  )}
                  <ClipboardCheck size={20} className="flex-shrink-0" />
                  {!collapsed && (
                    <span className="ms-3 font-medium text-sm">
                      {t("goals.reviews.title")}
                    </span>
                  )}
                </>
              )}
            </ModuleNavLink>
          )}

          {/* Approvals */}
          {canApprove && (
            <ModuleNavLink
              to="/goals/approvals"
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) => navLinkClass(isActive)}
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <div className="absolute start-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary-foreground rounded-e-full" />
                  )}
                  <CheckCheck size={20} className="flex-shrink-0" />
                  {!collapsed && (
                    <span className="ms-3 font-medium text-sm">
                      {t("goals.myApprovals")}
                    </span>
                  )}
                </>
              )}
            </ModuleNavLink>
          )}

          {/* Documents — workspace-wide DMS browser; contributors access their
              goal-linked evidence via the goal detail page instead. */}
          {canAdminGoals && (
            <ModuleNavLink
              to="/goals/documents"
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) => navLinkClass(isActive)}
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <div className="absolute start-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary-foreground rounded-e-full" />
                  )}
                  <FolderOpen size={20} className="flex-shrink-0" />
                  {!collapsed && (
                    <span className="ms-3 font-medium text-sm">
                      {t("goals.documents")}
                    </span>
                  )}
                </>
              )}
            </ModuleNavLink>
          )}

          {/* Metric Imports — bulk admin operation */}
          {canAdminGoals && (
            <ModuleNavLink
              to="/goals/metric-batches"
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) => navLinkClass(isActive)}
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <div className="absolute start-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary-foreground rounded-e-full" />
                  )}
                  <FileSpreadsheet size={20} className="flex-shrink-0" />
                  {!collapsed && (
                    <span className="ms-3 font-medium text-sm">
                      {t("goals.metricImport.title")}
                    </span>
                  )}
                </>
              )}
            </ModuleNavLink>
          )}

          {/* Templates */}
          <ModuleNavLink
            to="/goals/templates"
            onClick={() => setMobileMenuOpen(false)}
            className={({ isActive }) => navLinkClass(isActive)}
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <div className="absolute start-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary-foreground rounded-e-full" />
                )}
                <FileText size={20} className="flex-shrink-0" />
                {!collapsed && (
                  <span className="ms-3 font-medium text-sm">
                    {t("goals.templates.title")}
                  </span>
                )}
              </>
            )}
          </ModuleNavLink>

          {/* KPI Management */}
          <div className="mt-6 mb-2 px-3">
            {!collapsed && (
              <p className="text-xs font-semibold uppercase tracking-wider text-sidebar-foreground/75">
                {t("kpi.sidebarTitle")}
              </p>
            )}
          </div>

          <NavLink
            to="/goals/kpi"
            onClick={() => setMobileMenuOpen(false)}
            className={({ isActive }) => navLinkClass(isActive)}
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <div className="absolute start-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary-foreground rounded-e-full" />
                )}
                <BarChart3 size={20} className="flex-shrink-0" />
                {!collapsed && (
                  <span className="ms-3 font-medium text-sm">
                    {t("kpi.dashboard.title")}
                  </span>
                )}
              </>
            )}
          </NavLink>

          <NavLink
            to="/goals/kpi/dictionary"
            onClick={() => setMobileMenuOpen(false)}
            className={({ isActive }) => navLinkClass(isActive)}
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <div className="absolute start-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary-foreground rounded-e-full" />
                )}
                <BookOpen size={20} className="flex-shrink-0" />
                {!collapsed && (
                  <span className="ms-3 font-medium text-sm">
                    {t("kpi.dictionary.title")}
                  </span>
                )}
              </>
            )}
          </NavLink>

          <NavLink
            to="/goals/kpi/targets"
            onClick={() => setMobileMenuOpen(false)}
            className={({ isActive }) => navLinkClass(isActive)}
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <div className="absolute start-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary-foreground rounded-e-full" />
                )}
                <Crosshair size={20} className="flex-shrink-0" />
                {!collapsed && (
                  <span className="ms-3 font-medium text-sm">
                    {t("kpi.targets.title")}
                  </span>
                )}
              </>
            )}
          </NavLink>

          <ModuleNavLink
            to="/goals/kpi/performance"
            onClick={() => setMobileMenuOpen(false)}
            className={({ isActive }) => navLinkClass(isActive)}
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <div className="absolute start-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary-foreground rounded-e-full" />
                )}
                <TrendingUp size={20} className="flex-shrink-0" />
                {!collapsed && (
                  <span className="ms-3 font-medium text-sm">
                    {t("kpi.performance.title")}
                  </span>
                )}
              </>
            )}
          </ModuleNavLink>

          <ModuleNavLink
            to="/goals/kpi/approvals"
            onClick={() => setMobileMenuOpen(false)}
            className={({ isActive }) => navLinkClass(isActive)}
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <div className="absolute start-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary-foreground rounded-e-full" />
                )}
                <ClipboardCheck size={20} className="flex-shrink-0" />
                {!collapsed && (
                  <span className="ms-3 font-medium text-sm">
                    {t("kpi.approvals.title")}
                  </span>
                )}
              </>
            )}
          </ModuleNavLink>

          <NavLink
            to="/goals/kpi/benchmarks"
            onClick={() => setMobileMenuOpen(false)}
            className={({ isActive }) => navLinkClass(isActive)}
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <div className="absolute start-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary-foreground rounded-e-full" />
                )}
                <BarChart3 size={20} className="flex-shrink-0" />
                {!collapsed && (
                  <span className="ms-3 font-medium text-sm">Benchmarks</span>
                )}
              </>
            )}
          </NavLink>

          <ModuleNavLink
            to="/goals/kpi/segmentation"
            onClick={() => setMobileMenuOpen(false)}
            className={({ isActive }) => navLinkClass(isActive)}
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <div className="absolute start-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary-foreground rounded-e-full" />
                )}
                <Layers size={20} className="flex-shrink-0" />
                {!collapsed && (
                  <span className="ms-3 font-medium text-sm">Segmentation</span>
                )}
              </>
            )}
          </ModuleNavLink>

          <NavLink
            to="/goals/kpi/report"
            onClick={() => setMobileMenuOpen(false)}
            className={({ isActive }) => navLinkClass(isActive)}
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <div className="absolute start-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary-foreground rounded-e-full" />
                )}
                <FileText size={20} className="flex-shrink-0" />
                {!collapsed && (
                  <span className="ms-3 font-medium text-sm">KPI Report</span>
                )}
              </>
            )}
          </NavLink>

          <ModuleNavLink
            to="/goals/kpi/performance-bands"
            onClick={() => setMobileMenuOpen(false)}
            className={({ isActive }) => navLinkClass(isActive)}
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <div className="absolute start-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary-foreground rounded-e-full" />
                )}
                <Gauge size={20} className="flex-shrink-0" />
                {!collapsed && (
                  <span className="ms-3 font-medium text-sm">
                    Performance Bands
                  </span>
                )}
              </>
            )}
          </ModuleNavLink>

          <NavLink
            to="/goals/kpi/entries"
            onClick={() => setMobileMenuOpen(false)}
            className={({ isActive }) => navLinkClass(isActive)}
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <div className="absolute start-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary-foreground rounded-e-full" />
                )}
                <FileSpreadsheet size={20} className="flex-shrink-0" />
                {!collapsed && (
                  <span className="ms-3 font-medium text-sm">All Entries</span>
                )}
              </>
            )}
          </NavLink>
        </div>

        {/* Master Data Management */}
        {canAdminGoals && (
          <>
            <div className="mt-6 mb-2 px-3">
              {!collapsed && (
                <p className="text-xs font-semibold uppercase tracking-wider text-sidebar-foreground/75">
                  {t("kpi.masterData.title")}
                </p>
              )}
            </div>
            <div className="space-y-1">
              {(
                [
                  ["pillar", "Pillars", Database],
                  ["enabler", "Enablers", BookOpen],
                  ["objectives-tree", "Objectives Hierarchy", ListTree],
                  ["initiative", "Initiatives", Sparkles],
                  ["domain", "Domains", FolderOpen],
                  ["award-criterion", "Award Criteria", ClipboardCheck],
                  ["award-kpi-measure", "Award KPIs and Measures", Target],
                  ["award-sub-criterion", "Award Sub-Criteria", CheckCheck],
                  ["data-source", "Data Sources", FileSpreadsheet],
                  ["segmentation-dimension", "Segmentation Dimensions", Layers],
                ] as const
              ).map(([tabKey, label, Icon]) => (
                <NavLink
                  key={tabKey}
                  to={`/goals/kpi/master-data?tab=${tabKey}&standalone=1`}
                  onClick={() => setMobileMenuOpen(false)}
                  className={navLinkClass(isActiveMasterData(tabKey))}
                >
                  {isActiveMasterData(tabKey) && (
                    <div className="absolute start-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary-foreground rounded-e-full" />
                  )}
                  <Icon size={20} className="flex-shrink-0" />
                  {!collapsed && (
                    <span className="ms-3 font-medium text-sm">{label}</span>
                  )}
                </NavLink>
              ))}
            </div>
          </>
        )}

        {/* Divider + Quick Links */}
        {!collapsed && (
          <div className="my-6 border-t border-sidebar-foreground/10" />
        )}

        <NavLink
          to="/dashboard"
          onClick={() => setMobileMenuOpen(false)}
          className={`group flex items-center ${collapsed ? "justify-center" : ""} px-3 py-2.5 text-sidebar-foreground/90 hover:text-sidebar-foreground rounded-xl hover:bg-sidebar-foreground/10 transition-colors`}
        >
          <Home size={20} />
          {!collapsed && (
            <span className="ms-3 font-medium text-sm">
              {t("workflows.backToHome")}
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
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center ring-2 ring-sidebar-foreground/20">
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
              {t("workflows.signOut")}
            </button>
          </div>
        )}
      </div>
    </div>
  );

  // Hidden modules (constants/hiddenModules) can't be opened by direct link.
  if (isHiddenModulePath(pathname)) {
    return <Navigate to="/goals" replace />;
  }

  return (
    <div className="flex h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside
        className={`${collapsed ? "w-[72px]" : "w-[264px]"} bg-sidebar transition-all duration-300 flex-col hidden lg:flex relative overflow-y-auto`}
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
        className={`fixed inset-y-0 start-0 w-[264px] bg-sidebar z-50 transform transition-transform duration-300 lg:hidden overflow-y-auto ${mobileMenuOpen ? "translate-x-0" : "ltr:-translate-x-full rtl:translate-x-full"}`}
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
            <div className="hidden sm:flex items-center gap-2 text-sm">
              <Target className="w-4 h-4 text-blue-500" />
              <span className="text-slate-400">
                {t("goals.goalManagement")}
              </span>
            </div>
            <h1 className="text-lg font-bold text-slate-800 sm:hidden">
              {t("goals.title")}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            {/* Back to Home */}
            <Link
              to="/"
              className="flex items-center gap-2 px-3 py-2 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-xl transition-colors"
              title={t("workflows.backToHome")}
            >
              <Home className="w-5 h-5" />
              <span className="hidden md:inline text-sm font-medium">
                {t("workflows.backToHome")}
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
                <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-xl border border-slate-200 py-2 z-50 animate-scale-in origin-top-right">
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
                        {lang.code === "en"
                          ? "\u{1F1FA}\u{1F1F8}"
                          : "\u{1F1F8}\u{1F1E6}"}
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

            {/* Softphone */}
            {(isSuperAdmin || hasAnyPermission(["dashboard:ccm"])) && (
              <SoftphoneButton />
            )}

            {/* Notifications */}
            <NotificationBell />

            <ThemeToggle />

            <div className="hidden sm:block w-px h-8 bg-slate-200 dark:bg-muted" />

            {/* User Menu */}
            <div className="relative">
              <button
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                className="flex items-center gap-3 p-1.5 pr-3 hover:bg-slate-50 rounded-xl transition-colors focus:outline-none focus:ring-0 cursor-pointer group"
              >
                {user?.avatar ? (
                  <img
                    src={user.avatar}
                    alt={user.username}
                    className="w-9 h-9 rounded-xl object-cover"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-xl bg-linear-to-br from-primary to-accent flex items-center justify-center">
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

              {userMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setUserMenuOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50 animate-scale-in origin-top-right">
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
                        {t("workflows.backToHome")}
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
                        {t("workflows.signOut")}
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
          <div className="p-4 lg:p-8">
            <div className="max-w-7xl mx-auto">
              <Outlet />
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};
