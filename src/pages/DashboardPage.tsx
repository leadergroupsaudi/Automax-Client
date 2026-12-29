import React from "react";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { useAuthStore } from "../stores/authStore";
import { usePermissions } from "../hooks/usePermissions";
import { useLicense } from "../hooks/useLicense";
import { PERMISSIONS } from "../constants/permissions";
import { applicationLinkApi } from "../api/applicationLinks";
import { ssoApi } from "../api/sso";
import { ApplicationLinkSubModal } from "../components/ui/ApplicationLinkSubModal";
import type { ApplicationLink } from "../types";
import {
  Settings,
  AlertTriangle,
  GitBranch,
  FileBarChart,
  ArrowRight,
  FileText,
  MessageSquareWarning,
  HelpCircle,
  PhoneCallIcon,
  ExternalLink,
  Layers,
  Target,
  Radio,
  Briefcase,
} from "lucide-react";
import { getApplicationLinkIcon as getIconComponent } from "../constants/applicationLinkIcons";

interface NavigationCard {
  title: string;
  subtitle: string;
  description: string;
  href: string;
  icon: React.ElementType;
  permissions: string[];
  // Optional license feature code. If set and the feature is not licensed,
  // the card is hidden. Undefined for cards that point at foundational
  // modules (admin panel, etc.) which are always available.
  licenseFeature?: string;
}

// Normalize stored image paths: "application-links/x.jpg" → "/application-links/x.jpg"
const resolveImageUrl = (url: string) => {
  if (!url) return "";
  if (url.startsWith("http") || url.startsWith("/")) return url;
  return `/${url}`;
};

// Module cards: neutral surface, theme colour only on the icon chip and hover,
// so a theme change recolours the whole grid.
const moduleCard =
  "group relative flex min-h-[148px] w-full flex-col justify-between rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-5 text-start cursor-pointer transition-colors duration-200 hover:border-[hsl(var(--primary)/0.4)] hover:bg-[color-mix(in_oklab,hsl(var(--primary))_5%,hsl(var(--card)))]";
const moduleIcon =
  "flex size-10 items-center justify-center rounded-lg bg-[hsl(var(--primary)/0.1)] text-[hsl(var(--primary))]";
const moduleTitle =
  "mt-4 text-base font-semibold leading-tight text-[hsl(var(--foreground))]";
const moduleSubtitle = "mt-1 text-xs text-[hsl(var(--muted-foreground))]";
const moduleArrow =
  "size-4 shrink-0 text-[hsl(var(--muted-foreground))] transition-all duration-200 group-hover:text-[hsl(var(--primary))] ltr:group-hover:translate-x-0.5 rtl:-rotate-180 rtl:group-hover:-translate-x-0.5";

export const DashboardPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const { hasAnyPermission, hasPermission, isSuperAdmin } = usePermissions();
  const { isFeatureLicensed, hasLicense } = useLicense();
  const [brokenImages, setBrokenImages] = React.useState<Set<string>>(
    new Set(),
  );
  const [subLinksParent, setSubLinksParent] =
    React.useState<ApplicationLink | null>(null);
  const handleImageError = (id: string) =>
    setBrokenImages((prev) => new Set(prev).add(id));

  // Smart entry-point hrefs based on permissions
  const incidentsHref =
    isSuperAdmin || hasPermission(PERMISSIONS.INCIDENTS_VIEW)
      ? "/incidents"
      : hasPermission(PERMISSIONS.INCIDENTS_TRANSITION)
        ? "/incidents/my-assigned"
        : "/incidents/my-created";

  const requestsHref =
    isSuperAdmin || hasPermission(PERMISSIONS.REQUESTS_VIEW)
      ? "/requests"
      : hasPermission(PERMISSIONS.REQUESTS_TRANSITION)
        ? "/requests/my-assigned"
        : "/requests/my-created";

  const complaintsHref =
    isSuperAdmin || hasPermission(PERMISSIONS.COMPLAINTS_VIEW)
      ? "/complaints"
      : "/complaints/my-created";

  const queriesHref =
    isSuperAdmin || hasPermission(PERMISSIONS.QUERIES_VIEW)
      ? "/queries"
      : "/queries/my-created";

  const canAccessAppLinks =
    isSuperAdmin || hasPermission(PERMISSIONS.APPLICATION_LINKS_DASHBOARD);

  // Fetch active application links — only if the user has dashboard permission
  const { data: appLinksResponse } = useQuery({
    queryKey: ["application-links"],
    queryFn: () => applicationLinkApi.listActive(),
    enabled: canAccessAppLinks,
  });

  const applicationLinks = canAccessAppLinks
    ? appLinksResponse?.data || []
    : [];

  const navigationCards: NavigationCard[] = [
    {
      title: t("dashboard.adminPanel"),
      subtitle: t("dashboard.userAccessControl"),
      description: t("dashboard.usersRolesPermissions"),
      href: "/admin",
      icon: Settings,
      permissions: [PERMISSIONS.DASHBOARD_ADMIN],
    },
    {
      title: t("dashboard.incidentManagement"),
      subtitle: t("dashboard.trackResolve"),
      description: t("dashboard.createTrackManage"),
      href: incidentsHref,
      icon: AlertTriangle,
      permissions: [PERMISSIONS.DASHBOARD_INCIDENTS],
      licenseFeature: "incidents",
    },
    {
      title: t("dashboard.requestManagement", "Request Management"),
      subtitle: t("dashboard.serviceRequests", "Service Requests"),
      description: t(
        "dashboard.manageServiceRequests",
        "Handle and track service requests",
      ),
      href: requestsHref,
      icon: FileText,
      permissions: [PERMISSIONS.DASHBOARD_REQUESTS],
      // Requests are a record-type variant of incidents and share the feature code.
      licenseFeature: "incidents",
    },
    {
      title: t("dashboard.complaintManagement", "Complaint Management"),
      subtitle: t("dashboard.citizenComplaints", "Citizen Complaints"),
      description: t(
        "dashboard.manageComplaints",
        "Handle and resolve complaints",
      ),
      href: complaintsHref,
      icon: MessageSquareWarning,
      permissions: [PERMISSIONS.DASHBOARD_COMPLAINTS],
      licenseFeature: "complaints",
    },
    {
      title: t("dashboard.queryManagement", "Query Management"),
      subtitle: t("dashboard.citizenQueries", "Citizen Queries"),
      description: t(
        "dashboard.manageQueries",
        "Handle and respond to queries",
      ),
      href: queriesHref,
      icon: HelpCircle,
      permissions: [PERMISSIONS.DASHBOARD_QUERIES],
      licenseFeature: "queries",
    },
    {
      title: t("dashboard.workflowManagement"),
      subtitle: t("dashboard.designConfigure"),
      description: t("dashboard.buildWorkflows"),
      href: "/workflows",
      icon: GitBranch,
      permissions: [PERMISSIONS.DASHBOARD_WORKFLOWS],
      licenseFeature: "workflows",
    },
    {
      title: t("dashboard.reportsAnalytics"),
      subtitle: t("dashboard.insightsLogs"),
      description: t("dashboard.viewReportsLogs"),
      href: "/reports",
      icon: FileBarChart,
      permissions: [PERMISSIONS.REPORTS_VIEW],
      licenseFeature: "reports",
    },
    {
      title: t("dashboard.callCentreManagement"),
      subtitle: t("dashboard.callCentre"),
      description: t("dashboard.viewCall"),
      href: "/call-centre",
      icon: PhoneCallIcon,
      permissions: [PERMISSIONS.DASHBOARD_CALL_CENTRE],
      licenseFeature: "call_centre",
    },
    {
      title: t("dashboard.dispatcher", "Dispatch and Registry"),
      subtitle: t("dashboard.dispatchOperations", "Dispatch Operations"),
      description: t(
        "dashboard.manageDispatch",
        "Assign and track dispatched work",
      ),
      href: "/dispatcher",
      icon: Radio,
      permissions: [PERMISSIONS.DASHBOARD_DISPATCHER],
    },
    {
      title: t("dashboard.goalManagement"),
      subtitle: t("dashboard.trackAchieve"),
      description: t("dashboard.setGoalsTrackMetrics"),
      href: "/goals",
      icon: Target,
      permissions: [PERMISSIONS.DASHBOARD_GOALS],
      licenseFeature: "goals",
    },
    {
      title: t("eo.dashboard.title", "Executive Office"),
      subtitle: t("eo.dashboard.subtitle", "Correspondence & directives"),
      description: t(
        "eo.dashboard.description",
        "Track directives, memos and executive records",
      ),
      href: "/eo",
      icon: Briefcase,
      // The backend issues no `dashboard:eo` permission (checked against
      // internal/database/postgres.go), so the card is gated on eo:view.
      permissions: [PERMISSIONS.EO_VIEW],
      licenseFeature: "eo_platform",
    },
  ];

  // Filter cards by permission AND license. Cards without a licenseFeature
  // always pass the license check (admin panel, foundational modules).
  // Super admins always see everything (useful for debugging license config).
  const visibleCards = navigationCards.filter((card) => {
    const permOk =
      isSuperAdmin ||
      !card.permissions ||
      card.permissions.length === 0 ||
      hasAnyPermission(card.permissions);
    if (!permOk) return false;
    if (!card.licenseFeature) return true;
    if (isSuperAdmin) return true;
    // If license data hasn't loaded yet, show the card to avoid flicker.
    if (!hasLicense) return true;
    return isFeatureLicensed(card.licenseFeature);
  });

  const handleAppLinkClick = async (appLink: ApplicationLink) => {
    // Group cards open the sub-links modal instead of navigating
    if (appLink.children && appLink.children.length > 0) {
      setSubLinksParent(appLink);
      return;
    }

    if (!appLink.url) return;

    if (appLink.sso_enabled) {
      if (!appLink.sso_callback_url) {
        toast.warning(
          `"${appLink.name}" has SSO enabled but no callback URL is configured. Please contact your administrator.`,
        );
        return;
      }
      // Open blank tab immediately (before async call) to avoid popup blockers
      const newTab = window.open("", "_blank");
      try {
        const { data } = await ssoApi.launch(appLink.id);
        if (newTab) {
          newTab.location.href = data.redirect_url;
        }
      } catch {
        newTab?.close();
        window.open(appLink.url, "_blank", "noopener,noreferrer");
      }
    } else {
      window.open(appLink.url, "_blank", "noopener,noreferrer");
    }
  };

  const isArabic = i18n.language.startsWith("ar");

  const getLocalizedApplicationsLinks = (appLink: ApplicationLink) => ({
    name: isArabic ? appLink.name_ar || appLink.name : appLink.name,
    description: isArabic
      ? appLink.description_ar || appLink.description
      : appLink.description,
  });

  return (
    <div className="min-h-[calc(100vh-120px)] flex flex-col">
      {/* Welcome Section */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <h1 className="text-2xl font-bold text-[hsl(var(--foreground))]">
            {t("dashboard.welcome")}, {user?.first_name || user?.username}
          </h1>
        </div>
        <p className="text-[hsl(var(--muted-foreground))] ">
          {t("dashboard.whatToWorkOn")}
        </p>
      </div>

      {/* Navigation Cards Grid - 4 columns on large screens */}
      {visibleCards.length > 0 || applicationLinks.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Internal navigation cards */}
          {visibleCards.map((card) => {
            return (
              <Link key={card.title} to={card.href} className={moduleCard}>
                <div>
                  <div className={moduleIcon}>
                    <card.icon className="size-5" />
                  </div>
                  <h2 className={moduleTitle}>{card.title}</h2>
                  <p className={moduleSubtitle}>{card.subtitle}</p>
                </div>

                <div className="mt-4 flex items-center justify-between gap-3">
                  <p className="hidden text-xs text-[hsl(var(--muted-foreground))] sm:block">
                    {card.description}
                  </p>
                  <ArrowRight className={`${moduleArrow} ms-auto`} />
                </div>
              </Link>
            );
          })}

          {/* Application link cards */}
          {applicationLinks.map((appLink) => {
            const AppIcon = getIconComponent(appLink.icon);
            const hasImage =
              Boolean(appLink.image_url) && !brokenImages.has(appLink.id);
            const localizedAppLink = getLocalizedApplicationsLinks(appLink);
            return (
              <button
                key={appLink.id}
                onClick={() => handleAppLinkClick(appLink)}
                className={moduleCard}
              >
                {/* Group / external-link indicator */}
                <div className="absolute top-4 end-4 text-[hsl(var(--muted-foreground))]">
                  {appLink.children && appLink.children.length > 0 ? (
                    <Layers className="size-3.5" />
                  ) : (
                    <ExternalLink className="size-3.5" />
                  )}
                </div>

                <div>
                  <div className={moduleIcon}>
                    {hasImage ? (
                      <img
                        src={resolveImageUrl(appLink.image_url)}
                        alt={appLink.name}
                        className="size-5 object-contain"
                        onError={() => handleImageError(appLink.id)}
                      />
                    ) : (
                      <AppIcon className="size-5" />
                    )}
                  </div>
                  <h2 className={moduleTitle}>{localizedAppLink.name}</h2>
                  {localizedAppLink.description && (
                    <p className={`${moduleSubtitle} line-clamp-1`}>
                      {localizedAppLink.description}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-end">
                  <ArrowRight className={moduleArrow} />
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <div className="p-4 bg-[hsl(var(--muted))] rounded-full w-fit mx-auto mb-4">
              <Settings className="w-8 h-8 text-[hsl(var(--muted-foreground))]" />
            </div>
            <h3 className="text-lg font-semibold text-[hsl(var(--foreground))] mb-2">
              {t("dashboard.noAccessTitle", "No modules available")}
            </h3>
            <p className="text-[hsl(var(--muted-foreground))]">
              {t(
                "dashboard.noAccessDescription",
                "Contact your administrator to get access to modules.",
              )}
            </p>
          </div>
        </div>
      )}

      {/* System Status Footer */}
      <div className="mt-auto pt-8 flex items-center justify-center gap-3 py-4">
        <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
        <span className="text-sm text-[hsl(var(--muted-foreground))]">
          {t("dashboard.allSystemsOperational")}
        </span>
      </div>

      {/* Sub-links modal — opens when a group card is clicked */}
      <ApplicationLinkSubModal
        parent={subLinksParent}
        onClose={() => setSubLinksParent(null)}
        onLinkClick={handleAppLinkClick}
      />
    </div>
  );
};
