import React, { useState, useRef, useEffect } from "react";
import { Outlet, NavLink, useNavigate, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  HelpCircle,
  ChevronLeft,
  LogOut,
  Home,
  Menu,
  X,
  ChevronDown,
  Sparkles,
  List,
  Phone,
  Inbox,
  Languages,
  Mail,
  MessageSquare,
  ShieldCheck,
} from "lucide-react";
import { useAuthStore } from "../../stores/authStore";
import {
  setLanguage,
  getCurrentLanguage,
  supportedLanguages,
} from "../../i18n";
import ThemeToggle from "../common/ThemeToggle";
import CalendarToggle from "../common/CalendarToggle";
import { NotificationBell } from "../common/NotificationBell";
import { useSoftphoneStore } from "@/stores/softphoneStore";
import { SoftphoneButton } from "../sip/SoftphoneButton";
import { usePermissions } from "@/hooks/usePermissions";
import { PERMISSIONS } from "@/constants/permissions";

export const CallCentreLayout: React.FC = () => {
  const { t } = useTranslation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const { setIsOpen } = useSoftphoneStore();

  const [isLangOpen, setIsLangOpen] = useState(false);
  const [currentLang, setCurrentLang] = useState(getCurrentLanguage());
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const langRef = useRef<HTMLDivElement>(null);
  const { hasAnyPermission, isSuperAdmin, hasPermission } = usePermissions();

  const canViewCommunications = hasPermission(
    PERMISSIONS.COMMUNICATION_TRACK_VIEW,
  );
  const canViewRecordingHistory = hasPermission(
    PERMISSIONS.CALL_RECORDING_HISTORY,
  );

  const handleLanguageChange = async (langCode: string) => {
    if (langCode === currentLang) {
      setIsLangOpen(false);
      return;
    }
    await setLanguage(langCode);
    setCurrentLang(langCode);
    setIsLangOpen(false);
  };

  // Close language dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (langRef.current && !langRef.current.contains(event.target as Node)) {
        setIsLangOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const handleInitiateCall = () => {
      setIsOpen(true);
    };

    window.addEventListener("initiate-call", handleInitiateCall);
    return () =>
      window.removeEventListener("initiate-call", handleInitiateCall);
  }, [setIsOpen]);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Logo Section */}
      <div
        className={`h-[70px] flex items-center ${collapsed ? "justify-center px-2" : "px-5"} border-b border-sidebar-foreground/10`}
      >
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="w-10 h-10 bg-gradient-to-br from-primary to-accent rounded-xl flex items-center justify-center shadow-lg shadow-violet-500/30">
              <HelpCircle className="w-5 h-5 text-primary-foreground" />
            </div>
            <div className="absolute -top-1 -end-1 w-3 h-3 bg-primary rounded-full border-2 border-sidebar" />
          </div>
          {!collapsed && (
            <div>
              <h1 className="text-lg font-bold text-sidebar-foreground tracking-tight">
                {t("sidebar.callCentre")}
              </h1>
              <p className="text-[10px] text-sidebar-foreground/90 uppercase tracking-widest">
                {t("sidebar.management")}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Collapse Button - Desktop */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className={`hidden lg:flex absolute top-[75px] ${collapsed ? "start-[60px]" : "start-[248px]"} z-50 w-6 h-6 bg-sidebar border border-sidebar-foreground/20 rounded-full items-center justify-center text-sidebar-foreground/90 hover:text-sidebar-foreground hover:bg-sidebar-accent transition-all shadow-lg`}
      >
        <ChevronLeft
          className={`w-3.5 h-3.5 transition-transform ${collapsed ? "ltr:rotate-180 rtl:rotate-0" : "ltr:rotate-0 rtl:rotate-180"}`}
        />
      </button>

      {/* Navigation */}
      <nav className="flex-1 py-6 px-3 overflow-y-auto">
        {/* Main Actions */}

        <div className="space-y-1">
          <NavLink
            to="/call-centre/contacts"
            end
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
                  <div className="absolute start-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary-foreground ltr:rounded-r-full rtl:rounded-l-full" />
                )}
                <List size={20} className="flex-shrink-0" />
                {!collapsed && (
                  <span className="ms-3 font-medium text-sm">
                    {t("sidebar.contacts")}
                  </span>
                )}
              </>
            )}
          </NavLink>

          <NavLink
            to="/call-centre/history"
            end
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
                  <div className="absolute start-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary-foreground ltr:rounded-r-full rtl:rounded-l-full" />
                )}
                <Phone size={20} className="flex-shrink-0" />
                {!collapsed && (
                  <span className="ms-3 font-medium text-sm">
                    {t("sidebar.callHistory")}
                  </span>
                )}
              </>
            )}
          </NavLink>

          {canViewRecordingHistory ? (
            <NavLink
              to="/call-centre/recording-history"
              end
              onClick={() => setMobileMenuOpen(false)}
              title={collapsed ? t("sidebar.callRecordingHistory") : undefined}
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
                    <div className="absolute start-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary-foreground ltr:rounded-r-full rtl:rounded-l-full" />
                  )}
                  <ShieldCheck size={20} className="flex-shrink-0" />
                  {!collapsed && (
                    <>
                      <span className="ms-3 font-medium text-sm">
                        {t("sidebar.callRecordingHistory")}
                      </span>
                      <span
                        className={`ms-auto ps-2 text-[10px] font-bold uppercase tracking-wide ${
                          isActive
                            ? "text-sidebar-foreground"
                            : "text-emerald-400"
                        }`}
                      ></span>
                    </>
                  )}
                </>
              )}
            </NavLink>
          ) : null}

          {canViewCommunications ? (
            <NavLink
              to="/call-centre/communications"
              end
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
                    <div className="absolute start-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary-foreground ltr:rounded-r-full rtl:rounded-l-full" />
                  )}
                  <Inbox size={20} className="flex-shrink-0" />
                  {!collapsed && (
                    <span className="ms-3 font-medium text-sm">
                      {t("sidebar.communications")}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          ) : null}
          <NavLink
            to="/call-centre/email"
            end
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
                  <div className="absolute start-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary-foreground ltr:rounded-r-full rtl:rounded-l-full" />
                )}
                <Mail size={20} className="flex-shrink-0" />
                {!collapsed && (
                  <span className="ms-3 font-medium text-sm">
                    {t("sidebar.email")}
                  </span>
                )}
              </>
            )}
          </NavLink>

          <NavLink
            to="/call-centre/sms"
            end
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
                  <div className="absolute start-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary-foreground ltr:rounded-r-full rtl:rounded-l-full" />
                )}
                <MessageSquare size={20} className="flex-shrink-0" />
                {!collapsed && (
                  <span className="ms-3 font-medium text-sm">
                    {t("sidebar.sms")}
                  </span>
                )}
              </>
            )}
          </NavLink>
        </div>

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
                  className="w-10 h-10 rounded-xl object-cover ring-2 ring-violet-500/30"
                />
              ) : (
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-accent flex items-center justify-center ring-2 ring-violet-500/30">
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
    <div className="flex h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside
        className={`${
          collapsed ? "w-[72px]" : "w-[264px]"
        } bg-sidebar transition-all duration-300 flex-col hidden lg:flex relative`}
      >
        {renderSidebarContent()}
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
        {renderSidebarContent()}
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
              <span className="text-slate-400">{t("sidebar.callCentre")}</span>
              <span className="text-slate-300">/</span>
              <span className="font-semibold text-muted-foreground">
                {t("sidebar.management")}
              </span>
            </div>
            <h1 className="text-lg font-bold text-slate-800 sm:hidden">
              {t("sidebar.callCentre")}
            </h1>
          </div>

          <div className="flex items-center gap-3">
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
            {/* Softphone Toggle */}
            {(isSuperAdmin || hasAnyPermission(["dashboard:ccm"])) && (
              <SoftphoneButton />
            )}

            {/* Search */}
            {/* <div className="hidden md:flex items-center">
              <div className="relative">
                <Search className="absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder={t('sidebar.searchQueries')}
                  className="w-64 ps-10 pe-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-400 transition-all placeholder:text-slate-400"
                />
              </div>
            </div> */}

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
                <div className="absolute end-0 mt-2 w-48 bg-white rounded-xl shadow-xl border border-slate-200 py-2 z-50 animate-scale-in ltr:origin-top-right rtl:origin-top-left">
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
                          ? "bg-violet-50 text-primary"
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

            {/* Notifications */}
            <NotificationBell />

            <ThemeToggle />

            {/* Divider */}
            <div className="hidden sm:block w-px h-8 bg-background" />

            {/* User Menu */}
            <div className="relative">
              <button
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                className="flex items-center gap-3 p-1.5 pe-3 hover:bg-slate-50 rounded-xl transition-colors cursor-pointer group"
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
                      <Sparkles className="w-3 h-3 text-primary" />
                    )}
                    {user?.is_super_admin
                      ? t("profile.superAdmin")
                      : t("sidebar.user")}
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
                  <div className="absolute end-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50 animate-scale-in ltr:origin-top-right rtl:origin-top-left">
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
