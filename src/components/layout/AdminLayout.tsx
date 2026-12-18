import React, { useState, useRef, useEffect } from "react";
import { BrandLogo } from "@/components/common/BrandLogo";
import {
  Outlet,
  NavLink,
  useNavigate,
  useLocation,
  Link,
} from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Users,
  Shield,
  Key,
  Building2,
  MapPin,
  FolderTree,
  Tag,
  ChevronLeft,
  LogOut,
  Home,
  Menu,
  X,
  ChevronDown,
  Sparkles,
  Languages,
  Database,
  Link2,
  Settings,
  AlertTriangle,
  AlertOctagon,
  KeyRound,
  Zap,
  Lock,
  Webhook,
  BellRing,
  Globe2,
  FileStack,
} from "lucide-react";
import { useAuthStore } from "../../stores/authStore";
import usePermissions from "@/hooks/usePermissions";
import { authApi } from "../../api/auth";
import { setLoggingOut } from "../../api/client";
import {
  setLanguage,
  getCurrentLanguage,
  supportedLanguages,
} from "../../i18n";
import ThemeToggle from "../common/ThemeToggle";
import CalendarToggle from "../common/CalendarToggle";
import { NotificationBell } from "../common/NotificationBell";
import { SoftphoneButton } from "../sip/SoftphoneButton";
import { PERMISSIONS } from "@/constants/permissions";
import { LicenseGraceBanner } from "../common/LicenseGraceBanner";
import { useLicense } from "../../hooks/useLicense";

interface SidebarItem {
  icon: React.ElementType;
  labelKey: string;
  path: string;
  permission?: string;
  // License feature code. If set and the feature is not licensed, the item hides.
  // Undefined for foundational modules (users/roles/departments/etc.) that are
  // always available regardless of license.
  licenseFeature?: string;
  badge?: number;
}

interface SidebarSection {
  titleKey: string;
  items: SidebarItem[];
}

const sidebarSectionsConfig: SidebarSection[] = [
  {
    titleKey: "admin.userManagement",
    items: [
      {
        icon: Users,
        labelKey: "admin.users",
        path: "/admin/users",
        permission: "users:view",
      },
      {
        icon: Shield,
        labelKey: "admin.roles",
        path: "/admin/roles",
        permission: "roles:view",
      },
      {
        icon: Key,
        labelKey: "admin.permissions",
        path: "/admin/permissions",
        permission: "permissions:view",
      },
    ],
  },
  {
    titleKey: "admin.organization",
    items: [
      {
        icon: Building2,
        labelKey: "admin.departments",
        path: "/admin/departments",
        permission: "departments:view",
      },
      {
        icon: MapPin,
        labelKey: "admin.locations",
        path: "/admin/locations",
        permission: "locations:view",
      },
      {
        icon: FolderTree,
        labelKey: "admin.classifications",
        path: "/admin/classifications",
        permission: "classifications:view",
      },
      {
        icon: Tag,
        labelKey: "admin.categories",
        path: "/admin/categories",
        permission: "categories:view",
      },
    ],
  },
  {
    titleKey: "admin.system",
    items: [
      {
        icon: Database,
        labelKey: "lookups.title",
        path: "/admin/lookups",
        permission: "lookups:view",
      },

      {
        icon: Link2,
        labelKey: "admin.applicationLinks",
        path: "/admin/application-links",
        permission: "application-links:view",
      },
      {
        icon: Settings,
        labelKey: "admin.systemSettings",
        path: "/admin/settings",
        permission: "settings:update",
      },
      {
        icon: Database,
        labelKey: "admin.actionLogs",
        path: "/admin/action-logs",
        permission: "action-logs:view",
      },
      {
        icon: AlertOctagon,
        labelKey: "admin.errorLog",
        path: "/admin/error-logs",
        permission: PERMISSIONS.ERROR_LOGS_VIEW,
      },
      {
        icon: AlertTriangle,
        labelKey: "admin.escalationManagement",
        path: "/admin/escalation-groups",
        permission: PERMISSIONS.ESCALATION_GROUPS_VIEW,
        licenseFeature: "escalation",
      },
      {
        icon: BellRing,
        labelKey: "notificationTemplates.title",
        path: "/admin/templates",
        permission: "templates:read",
      },
      {
        icon: KeyRound,
        labelKey: "admin.license",
        path: "/admin/license",
        permission: PERMISSIONS.LICENSE_VIEW,
      },
      // The Executive Office record-type designer. Gated on the WRITE
      // permission (the catalogue reads are eo:view, which nearly everyone in
      // EO holds) and on the eo_platform licence feature, the same pair the
      // backend puts on /admin/eo-record-types.
      {
        icon: FileStack,
        labelKey: "eo.types.navLabel",
        path: "/admin/eo-record-types",
        permission: PERMISSIONS.EO_TYPES_MANAGE,
        licenseFeature: "eo_platform",
      },
    ],
  },
  {
    titleKey: "admin.integrations",
    items: [
      {
        icon: Zap,
        labelKey: "admin.integrationScripts",
        path: "/admin/integration-scripts",
        permission: "admin:integration",
      },
      {
        icon: Lock,
        labelKey: "admin.integrationVariables",
        path: "/admin/integration-variables",
        permission: "admin:integration",
      },
      {
        icon: Webhook,
        labelKey: "admin.webhookConfigs",
        path: "/admin/webhook-configs",
        permission: "admin:integration",
      },
      {
        icon: Globe2,
        labelKey: "admin.momraIntegration",
        path: "/admin/momra-integration",
        permission: "admin:integration",
      },
    ],
  },
];

export const AdminLayout: React.FC = () => {
  const { t } = useTranslation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [isLangOpen, setIsLangOpen] = useState(false);
  const [currentLang, setCurrentLang] = useState(getCurrentLanguage());
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const langRef = useRef<HTMLDivElement>(null);
  const { hasAnyPermission, isSuperAdmin } = usePermissions();
  const { isFeatureLicensed, hasLicense } = useLicense();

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

  const hasPermission = (permission?: string): boolean => {
    if (!permission) return true;
    if (user?.is_super_admin) return true;
    return user?.permissions?.includes(permission) ?? false;
  };

  // Filter sections based on permissions AND license features.
  // License hasn't loaded yet → show everything (avoids flicker on first paint).
  // Super admin → show everything regardless of license (useful for debug/support).
  const itemAllowed = (item: SidebarItem) => {
    if (!hasPermission(item.permission)) return false;
    if (!item.licenseFeature) return true;
    if (isSuperAdmin) return true;
    if (!hasLicense) return true;
    return isFeatureLicensed(item.licenseFeature);
  };
  const filteredSections = sidebarSectionsConfig
    .map((section) => ({
      ...section,
      items: section.items.filter(itemAllowed),
    }))
    .filter((section) => section.items.length > 0);

  // Flat list for page title
  const allSidebarItems = sidebarSectionsConfig.flatMap((s) => s.items);

  const getPageTitle = () => {
    const path = location.pathname;
    if (path === "/admin" || path === "/admin/users") return t("admin.title");
    const item = allSidebarItems.find((i) => path.startsWith(i.path));
    return item ? t(item.labelKey) : t("admin.title");
  };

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
        {filteredSections.map((section, sectionIndex) => (
          <div
            key={section.titleKey}
            className={sectionIndex > 0 ? "mt-6" : ""}
          >
            {!collapsed && (
              <p className="px-3 mb-3 text-[10px] font-semibold text-sidebar-foreground/75 uppercase tracking-wider">
                {t(section.titleKey)}
              </p>
            )}
            <div className="space-y-1">
              {section.items.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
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
                      <item.icon size={20} className="flex-shrink-0" />
                      {!collapsed && (
                        <>
                          <span className="ms-3 font-medium text-sm">
                            {t(item.labelKey)}
                          </span>
                          {item.badge && (
                            <span className="ms-auto bg-rose-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-md">
                              {item.badge}
                            </span>
                          )}
                        </>
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}

        {!collapsed && (
          <>
            <div className="my-6 border-t border-sidebar-foreground/10" />
            <p className="px-3 mb-3 text-[10px] font-semibold text-sidebar-foreground/75 uppercase tracking-wider">
              {t("admin.quickLinks")}
            </p>
          </>
        )}

        <NavLink
          to="/dashboard"
          onClick={() => setMobileMenuOpen(false)}
          className={`group flex items-center ${collapsed ? "justify-center" : ""} px-3 py-2.5 text-sidebar-foreground/90 hover:text-sidebar-foreground rounded-xl hover:bg-sidebar-foreground/10 transition-colors`}
        >
          <Home size={20} />
          {!collapsed && (
            <span className="ms-3 font-medium text-sm">
              {t("admin.backToApp")}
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
                  className="w-10 h-10 rounded-xl object-cover ring-2 ring-primary/30"
                />
              ) : (
                <div className="w-10 h-10 rounded-xl bg-linear-to-br from-primary to-accent flex items-center justify-center ring-2 ring-primary/30">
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
              {t("auth.logout")}
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-screen ">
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
              <span className="text-slate-400">{t("admin.title")}</span>
              <span className="text-slate-300">/</span>
              <span className="font-semibold text-slate-700 dark:text-muted-foreground">
                {getPageTitle()}
              </span>
            </div>
            <h1 className="text-lg font-bold text-slate-800 sm:hidden">
              {getPageTitle()}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            {/* Search - Commented out for now
            <div className="hidden md:flex items-center">
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder={t('common.search') + '...'}
                  className="w-64 pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-400 transition-all placeholder:text-slate-400"
                />
                <kbd className="absolute right-3 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-medium text-slate-400 bg-white border border-slate-200 rounded">
                  ⌘K
                </kbd>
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
                          ? "bg-primary/10 text-primary"
                          : "text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span className="text-lg">
                        {lang.code === "en" ? "🇺🇸" : "🇸🇦"}
                      </span>
                      <div className="text-left">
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
                className="flex items-center gap-3 p-1.5 pr-3 hover:bg-slate-50 cursor-pointer rounded-xl transition-colors group"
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
                <div className="hidden sm:block text-left">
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
                  <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50 animate-scale-in origin-top-right">
                    <div className="px-4 py-3 border-b border-slate-100">
                      <p className="text-sm font-medium text-slate-700">
                        {user?.email}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {user?.roles?.[0]?.name || t("sidebar.user")}
                      </p>
                    </div>
                    <div className="py-2">
                      <NavLink
                        to="/profile"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-600 hover:bg-slate-50 transition-colors"
                      >
                        <Users className="w-4 h-4" />
                        {t("nav.viewProfile")}
                      </NavLink>
                      <NavLink
                        to="/dashboard"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-600 hover:bg-slate-50 transition-colors"
                      >
                        <Home className="w-4 h-4" />
                        {t("admin.backToApp")}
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
                        {t("auth.logout")}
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
          <LicenseGraceBanner />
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
