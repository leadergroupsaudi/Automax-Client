import { MapPin } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FALLBACK_MAP_CENTER } from "@/api/mapConfig";
import { Input, Switch } from "@/components/form";

// Form state for the default map center; strings so fields can be edited freely.
export interface MapCenterDraft {
  latitude: string;
  longitude: string;
  zoom: string;
}

interface Props {
  value: MapCenterDraft;
  // eslint-disable-next-line no-unused-vars
  onChange: (_value: MapCenterDraft) => void;
  // Shown when no center has been saved yet.
  notConfigured?: boolean;
  // Everything is read-only while the saved config is still loading.
  disabled?: boolean;
  // Address search box on maps.
  searchEnabled: boolean;
  // eslint-disable-next-line no-unused-vars
  onSearchEnabledChange: (_enabled: boolean) => void;
  // Save / Cancel row at the bottom of the card.
  actions?: React.ReactNode;
}

export function MapConfigCard({
  value,
  onChange,
  notConfigured,
  disabled,
  searchEnabled,
  onSearchEnabledChange,
  actions,
}: Props) {
  const { t } = useTranslation();
  const set =
    (field: keyof MapCenterDraft) => (e: React.ChangeEvent<HTMLInputElement>) =>
      onChange({ ...value, [field]: e.target.value });

  return (
    <div className="bg-[hsl(var(--card))] rounded-xl p-6 shadow-sm border border-[hsl(var(--border))]">
      <div className="flex items-center gap-3 mb-2">
        <MapPin className="w-5 h-5 text-primary" />
        <h2 className="text-xl font-semibold text-[hsl(var(--foreground))]">
          {t("settings.map.title", "Map configuration")}
        </h2>
      </div>
      <p className="text-sm text-[hsl(var(--muted-foreground))] mb-6">
        {t("settings.map.description", "How maps behave across the app.")}
      </p>

      <div className="flex items-center justify-between gap-4 p-4 bg-[hsl(var(--muted))] rounded-lg mb-6">
        <div className="flex-1">
          <h3 className="text-sm font-semibold text-[hsl(var(--foreground))]">
            {t("settings.map.search", "Map search")}
          </h3>
          <p className="text-xs text-[hsl(var(--muted-foreground))] mt-1">
            {t(
              "settings.map.searchDesc",
              "Show the address search box on maps (location picker and dispatcher map).",
            )}
          </p>
        </div>
        <Switch
          aria-label={t("settings.map.search", "Map search")}
          checked={searchEnabled}
          disabled={disabled}
          onChange={onSearchEnabledChange}
        />
      </div>

      <h3 className="text-sm font-semibold text-[hsl(var(--foreground))]">
        {t("settings.map.defaultCenter", "Default center")}
      </h3>
      <p className="text-xs text-[hsl(var(--muted-foreground))] mt-1 mb-4">
        {t(
          "settings.map.defaultCenterDesc",
          "Where maps open before a location is picked.",
        )}
        {notConfigured &&
          " " +
            t(
              "settings.map.notConfigured",
              "Not set yet — maps currently open at Riyadh.",
            )}
      </p>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <Input
            label={t("settings.map.latitude", "Latitude")}
            type="text"
            inputMode="decimal"
            value={value.latitude}
            onChange={set("latitude")}
            disabled={disabled}
            placeholder={String(FALLBACK_MAP_CENTER.latitude)}
          />
        </div>
        <div>
          <Input
            label={t("settings.map.longitude", "Longitude")}
            type="text"
            inputMode="decimal"
            value={value.longitude}
            onChange={set("longitude")}
            disabled={disabled}
            placeholder={String(FALLBACK_MAP_CENTER.longitude)}
          />
        </div>
        <div>
          <Input
            label={t("settings.map.zoom", "Zoom (1–20)")}
            type="number"
            min={1}
            max={20}
            value={value.zoom}
            onChange={set("zoom")}
            disabled={disabled}
            placeholder={String(FALLBACK_MAP_CENTER.zoom)}
          />
        </div>
      </div>
      {actions}
    </div>
  );
}
