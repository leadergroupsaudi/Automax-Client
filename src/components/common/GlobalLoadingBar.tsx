import React, { useEffect, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { apiActivity } from "../../lib/apiActivity";

const SHOW_AFTER_MS = 300;

export const GlobalLoadingBar: React.FC = () => {
  const { t } = useTranslation();
  const busy =
    useSyncExternalStore(apiActivity.subscribe, apiActivity.count) > 0;
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(
      () => setVisible(busy),
      busy ? SHOW_AFTER_MS : 0,
    );
    return () => window.clearTimeout(timer);
  }, [busy]);

  if (!visible) return null;
  return (
    <div
      role="progressbar"
      aria-label={t("common.loading", "Loading…")}
      aria-busy="true"
      className="fixed inset-x-0 top-0 z-[9999] h-1 overflow-hidden bg-[hsl(var(--primary)/0.15)] pointer-events-none"
    >
      <div className="global-loading-bar h-full w-1/3 bg-[hsl(var(--primary))]" />
    </div>
  );
};

export default GlobalLoadingBar;
