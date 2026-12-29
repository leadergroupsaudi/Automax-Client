import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import { publicUrl } from "../../utils/publicUrl";
import { toCoordinate } from "../../utils/coordinates";
import BaseMapLayer from "../maps/BaseMapLayer";
import GoogleBaseMap from "../maps/google/GoogleBaseMap";
import MapSwitch from "../maps/MapSwitch";
import { useMapProvider } from "../../utils/mapProvider";
import {
  useMapDefaultCenter,
  useMapSearchEnabled,
} from "../../hooks/useMapConfig";
import { isGisEnabled } from "../../api/mapConfig";
import {
  reverseGeocodeGoogle,
  searchGooglePlaces,
  type GeoAddress,
  type PlaceSuggestion,
} from "../../utils/googleGeo";
import {
  AdvancedMarker,
  ControlPosition,
  useMap as useGoogleMap,
} from "@vis.gl/react-google-maps";
import { useTranslation } from "react-i18next";
import { integrationApi } from "@/api/integration";
import { toast } from "sonner";

import {
  MapContainer,
  Marker,
  useMapEvents,
  useMap,
  ZoomControl,
} from "react-leaflet";
import { Icon } from "leaflet";
import {
  MapPin,
  Loader2,
  Navigation,
  X,
  Search,
  Maximize2,
  Minimize2,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/ui/button";
import "leaflet/dist/leaflet.css";
import { useDebounce } from "@/hooks/useDebounce";
import { GEOCODE_DEBOUNCE_MS, GEOCODE_MIN_CHARS } from "@/constants/search";

const ENABLE_GIS = isGisEnabled();

// Fix for default marker icon - using local images
const defaultIcon = new Icon({
  iconUrl: publicUrl("images/leaflet/marker-icon.png"),
  iconRetinaUrl: publicUrl("images/leaflet/marker-icon-2x.png"),
  shadowUrl: publicUrl("images/leaflet/marker-shadow.png"),
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

export interface LocationData {
  latitude: number;
  longitude: number;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  postal_code?: string;
  district?: string;
  gis?: {
    plan_no: string;
    street_fullname: string;
    district_name: string;
    municipality_name: string;
    isInsideBoundary: boolean;
  };
}

export interface LocationPickerProps {
  value?: LocationData;
  // eslint-disable-next-line no-unused-vars
  onChange: (_location: LocationData | undefined) => void;
  required?: boolean;
  error?: string;
  label?: string;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  // Show editable Latitude/Longitude inputs under the controls.
  showCoordinateInputs?: boolean;
  // Make the Latitude/Longitude inputs read-only (they follow the map).
  coordinatesReadOnly?: boolean;
  // eslint-disable-next-line no-unused-vars
  onCoordinateErrorChange?: (_error: string | undefined) => void;
}

const COORDINATE_PATTERN = /^-?\d+(\.\d+)?$/;

interface CoordinateErrors {
  lat?: string;
  lng?: string;
}

/** Validate latitude and longitude independently, one message per field. */
function getCoordinateErrors(
  lat: string,
  lng: string,
  // eslint-disable-next-line no-unused-vars
  t: (_key: string, _fallback: string) => string,
): CoordinateErrors {
  const latValue = lat.trim();
  const lngValue = lng.trim();
  const errors: CoordinateErrors = {};
  if (!latValue && !lngValue) return errors;

  if (!latValue) {
    errors.lat = t("locationPicker.latitudeRequired", "Latitude is required");
  } else if (!COORDINATE_PATTERN.test(latValue)) {
    errors.lat = t(
      "locationPicker.latitudeInvalid",
      "Latitude must be a number",
    );
  } else {
    const n = parseFloat(latValue);
    if (n < -90 || n > 90) {
      errors.lat = t(
        "locationPicker.latitudeOutOfRange",
        "Latitude must be between -90 and 90",
      );
    }
  }

  if (!lngValue) {
    errors.lng = t("locationPicker.longitudeRequired", "Longitude is required");
  } else if (!COORDINATE_PATTERN.test(lngValue)) {
    errors.lng = t(
      "locationPicker.longitudeInvalid",
      "Longitude must be a number",
    );
  } else {
    const n = parseFloat(lngValue);
    if (n < -180 || n > 180) {
      errors.lng = t(
        "locationPicker.longitudeOutOfRange",
        "Longitude must be between -180 and 180",
      );
    }
  }
  return errors;
}

interface NominatimResponse {
  display_name: string;
  lat: string;
  lon: string;
  address: {
    road?: string;
    house_number?: string;
    suburb?: string;
    city?: string;
    town?: string;
    village?: string;
    state?: string;
    country?: string;
    postcode?: string;
    county?: string;
    state_district?: string;
    district?: string;
    province?: string;
  };
}

// Component to handle map clicks
function MapClickHandler({
  onLocationSelect,
}: {
  // eslint-disable-next-line no-unused-vars
  onLocationSelect: (_latlng: { lat: number; lng: number }) => void;
}) {
  useMapEvents({
    click: (e) => {
      onLocationSelect(e.latlng);
    },
  });
  return null;
}

// Component to recenter map when location changes
function MapCenterUpdater({
  center,
  zoom = 15,
}: {
  center: [number, number] | null;
  zoom?: number;
}) {
  const map = useMap();

  useEffect(() => {
    if (center) {
      map.setView(center, zoom);
    }
  }, [center, zoom, map]);

  return null;
}

// Same as MapCenterUpdater, for the native Google map.
function GoogleMapCenterUpdater({
  center,
  zoom = 15,
}: {
  center: [number, number] | null;
  zoom?: number;
}) {
  const map = useGoogleMap();

  useEffect(() => {
    if (map && center) {
      map.panTo({ lat: center[0], lng: center[1] });
      map.setZoom(zoom);
    }
  }, [center, zoom, map]);

  return null;
}

// Recent lookups by coordinates, shared by every picker on the page (e.g. the
// inline picker and its expand modal), so one pick makes one address + GIS
// request instead of several.
const LOOKUP_TTL_MS = 10_000;
const lookupCache = new Map<
  string,
  { at: number; result: Promise<Partial<LocationData>> }
>();

const coordKey = (lat: number, lng: number) =>
  `${lat.toFixed(6)},${lng.toFixed(6)}`;

function reverseGeocode(
  lat: number,
  lng: number,
  useGoogle = false,
): Promise<Partial<LocationData>> {
  const key = `${coordKey(lat, lng)},${useGoogle ? "g" : "o"}`;
  const now = Date.now();
  for (const [k, entry] of lookupCache) {
    if (now - entry.at > LOOKUP_TTL_MS) lookupCache.delete(k);
  }
  const cached = lookupCache.get(key);
  if (cached) return cached.result;
  const result = fetchLocationDetails(lat, lng, useGoogle);
  lookupCache.set(key, { at: now, result });
  return result;
}

async function fetchLocationDetails(
  lat: number,
  lng: number,
  useGoogle: boolean,
): Promise<Partial<LocationData>> {
  // The address lookup and the GIS check run side by side and fail
  // independently: a geocoding failure (Nominatim rate limit, Google key or
  // Geocoding API problem) must not skip the GIS boundary check.
  const [addressResult, gisResult] = await Promise.allSettled([
    lookupAddress(lat, lng, useGoogle),
    ENABLE_GIS ? integrationApi.gisLocation({ lat, lng }) : undefined,
  ]);

  let base: GeoAddress = {};
  if (addressResult.status === "fulfilled") {
    base = addressResult.value;
  } else {
    // eslint-disable-next-line no-console
    console.error("Reverse geocoding error:", addressResult.reason);
  }

  let gisData = undefined;
  if (ENABLE_GIS) {
    if (gisResult.status === "fulfilled") {
      gisData = gisResult.value;
      if (!gisData?.data?.isInsideBoundary) {
        toast.error("Location is outside the boundary");
      }
    } else {
      // eslint-disable-next-line no-console
      console.error("GIS identify error:", gisResult.reason);
    }
  }

  const gisAddress = `${gisData?.data?.plan_no}, ${gisData?.data?.street_fullname}, ${gisData?.data?.municipality_name}, ${gisData?.data?.district_name}`;

  return {
    ...base,
    address: gisData?.data?.isInsideBoundary ? gisAddress : base.address,
    gis: gisData ? gisData.data : undefined,
  };
}

async function lookupAddress(
  lat: number,
  lng: number,
  useGoogle: boolean,
): Promise<GeoAddress> {
  if (useGoogle) return reverseGeocodeGoogle(lat, lng);

  const response = await fetch(
    `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&addressdetails=1`,
    {
      headers: {
        "Accept-Language": "en",
      },
    },
  );

  if (!response.ok) {
    throw new Error("Geocoding failed");
  }

  const data: NominatimResponse = await response.json();
  return {
    address: data.display_name,
    city: data.address.city || data.address.town || data.address.village,
    state: data.address.state || data.address.province,
    country: data.address.country,
    postal_code: data.address.postcode,
    district:
      data.address.district ||
      data.address.county ||
      data.address.state_district ||
      data.address.suburb,
  };
}

// Coerce latitude/longitude to numbers (the API can send them as strings);
// drops the location if either isn't a valid number.
function normalizeLocation(
  location: LocationData | undefined,
): LocationData | undefined {
  if (!location) return undefined;
  const latitude = toCoordinate(location.latitude);
  const longitude = toCoordinate(location.longitude);
  if (latitude === undefined || longitude === undefined) return undefined;
  if (latitude === location.latitude && longitude === location.longitude) {
    return location;
  }
  return { ...location, latitude, longitude };
}

export function LocationPicker({
  value: rawValue,
  onChange,
  required,
  error,
  label,
  isExpanded = false,
  onToggleExpand,
  showCoordinateInputs = false,
  coordinatesReadOnly = false,
  onCoordinateErrorChange,
}: LocationPickerProps) {
  const { t } = useTranslation();
  const value = useMemo(() => normalizeLocation(rawValue), [rawValue]);
  const { provider } = useMapProvider();
  const isGoogle = provider === "google";
  const [isLoading, setIsLoading] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [geoError, setGeoError] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  // Set when `searchQuery` was written by picking a suggestion rather than by
  // typing. Selecting fills the box with the chosen label, which would
  // otherwise look like a new search to the debounced effect below and
  // reopen the dropdown the selection just closed.
  const skipNextSearchRef = useRef(false);
  const [mapCenter, setMapCenter] = useState<[number, number] | null>(
    value?.latitude && value?.longitude
      ? [value.latitude, value.longitude]
      : null,
  );
  const [GISData, setGISData] = useState<any>(null);
  const [latInput, setLatInput] = useState<string>(
    value?.latitude !== undefined ? String(value.latitude) : "",
  );
  const [lngInput, setLngInput] = useState<string>(
    value?.longitude !== undefined ? String(value.longitude) : "",
  );
  const [latTouched, setLatTouched] = useState(false);
  const [lngTouched, setLngTouched] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const coordTimeout = useRef<any>(null);
  // Coordinates this picker last looked up (address + GIS).
  const lookedUpRef = useRef<string | null>(null);

  const searchRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Where the map opens before a point is picked: the default center set by a
  // super admin in Settings → Map (configs store).
  const {
    latitude: defaultLat,
    longitude: defaultLng,
    zoom: defaultZoom,
  } = useMapDefaultCenter();
  // Address search box, switchable in Settings → Map configuration.
  const searchEnabled = useMapSearchEnabled();
  const defaultCenter = useMemo<[number, number]>(
    () => [defaultLat, defaultLng],
    [defaultLat, defaultLng],
  );

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        searchRef.current &&
        !searchRef.current.contains(event.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSearch = useCallback(
    async (query: string, isStale: () => boolean = () => false) => {
      if (!query || query.length < GEOCODE_MIN_CHARS) {
        setSuggestions([]);
        return;
      }

      setIsSearching(true);
      try {
        if (isGoogle) {
          const places = await searchGooglePlaces(query);
          if (isStale()) return;
          setSuggestions(places);
          setShowSuggestions(true);
          return;
        }

        const response = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&addressdetails=1&limit=5`,
          {
            headers: {
              "Accept-Language": "en",
            },
          },
        );

        if (response.ok) {
          const data: NominatimResponse[] = await response.json();
          // Checked after awaiting the body, as the Google path does above:
          // without it a slow earlier reply can overwrite newer suggestions
          // or reopen a dropdown the user has since closed.
          if (isStale()) return;
          setSuggestions(
            data.map((result) => ({
              label: result.display_name,
              resolve: async () => ({
                latitude: parseFloat(result.lat),
                longitude: parseFloat(result.lon),
                address: result.display_name,
                city:
                  result.address.city ||
                  result.address.town ||
                  result.address.village,
                state: result.address.state || result.address.province,
                country: result.address.country,
                postal_code: result.address.postcode,
                district:
                  result.address.district ||
                  result.address.county ||
                  result.address.state_district ||
                  result.address.suburb,
              }),
            })),
          );
          setShowSuggestions(true);
        }
      } catch (err) {
        if (isStale()) return;
        // eslint-disable-next-line no-console
        console.error("Search error:", err);
      } finally {
        if (!isStale()) setIsSearching(false);
      }
    },
    [isGoogle],
  );

  const onSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const query = e.target.value;
    // A real edit: whatever a previous selection set is no longer current.
    skipNextSearchRef.current = false;
    setSearchQuery(query);

    if (query.length < GEOCODE_MIN_CHARS) {
      setSuggestions([]);
      setShowSuggestions(false);
    }
  };

  // Debounced place lookup. `stale` drops a response that a newer search has
  // already superseded, so an older reply cannot overwrite newer suggestions.
  const debouncedSearchQuery = useDebounce(searchQuery, GEOCODE_DEBOUNCE_MS);
  useEffect(() => {
    const q = debouncedSearchQuery.trim();
    if (q.length < GEOCODE_MIN_CHARS) {
      // The cleanup below marks an in-flight lookup stale, so its own
      // `finally` returns early and never lowers the flag; lower it here or
      // the spinner keeps turning after the box is cleared.
      setIsSearching(false);
      return;
    }
    // Consume the flag: this run is the echo of a selection, so skip the
    // lookup. Cleared either way, so the next keystroke searches normally.
    if (skipNextSearchRef.current) {
      skipNextSearchRef.current = false;
      return;
    }

    let stale = false;
    handleSearch(q, () => stale);
    return () => {
      stale = true;
    };
  }, [debouncedSearchQuery, handleSearch]);

  const handleSelectSuggestion = useCallback(
    async (suggestion: PlaceSuggestion) => {
      // Close the dropdown as soon as a location is picked.
      setShowSuggestions(false);

      let locationData: LocationData;
      try {
        locationData = await suggestion.resolve();
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error("Place lookup error:", err);
        return;
      }

      onChange(locationData);
      setMapCenter([locationData.latitude, locationData.longitude]);
      skipNextSearchRef.current = true;
      setSearchQuery(suggestion.label);
      // Clear old suggestions so the dropdown doesn't reopen on input focus.
      setSuggestions([]);

      // Restore focus to input to avoid browser scroll-to-top on suggestion button unmount
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 0);
    },
    [onChange],
  );

  const handleGetCurrentLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setGeoError(t("locationPicker.geolocationNotSupported"));
      return;
    }

    setIsLoading(true);
    setGeoError("");

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;

        // Reverse geocode to get address
        lookedUpRef.current = coordKey(latitude, longitude);
        const addressData = await reverseGeocode(latitude, longitude, isGoogle);

        const locationData: LocationData = {
          latitude,
          longitude,
          ...addressData,
        };
        setGISData(locationData.gis);
        onChange(locationData);
        setMapCenter([latitude, longitude]);
        setIsLoading(false);
      },
      (error) => {
        setIsLoading(false);
        switch (error.code) {
          case error.PERMISSION_DENIED:
            setGeoError(t("locationPicker.permissionDenied"));
            break;
          case error.POSITION_UNAVAILABLE:
            setGeoError(t("locationPicker.locationUnavailable"));
            break;
          case error.TIMEOUT:
            setGeoError(t("locationPicker.locationTimeout"));
            break;
          default:
            setGeoError(t("locationPicker.locationFailed"));
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  }, [onChange, t, isGoogle]);

  const handleMapClick = useCallback(
    async (latlng: { lat: number; lng: number }) => {
      setIsLoading(true);
      // Always commit the coordinates, even if the address lookup fails, so
      // the parent never keeps stale values.
      let addressData: Partial<LocationData> = {};
      lookedUpRef.current = coordKey(latlng.lat, latlng.lng);
      try {
        addressData = await reverseGeocode(latlng.lat, latlng.lng, isGoogle);
      } catch {
        addressData = {};
      }

      const locationData: LocationData = {
        latitude: latlng.lat,
        longitude: latlng.lng,
        ...addressData,
      };
      setGISData(locationData.gis);
      onChange(locationData);
      setMapCenter([latlng.lat, latlng.lng]);
      setIsLoading(false);
    },
    [onChange, isGoogle],
  );

  const handleClear = useCallback(() => {
    lookedUpRef.current = null;
    onChange(undefined);
    setMapCenter(null);
  }, [onChange]);

  const coordErrors: CoordinateErrors = showCoordinateInputs
    ? getCoordinateErrors(latInput, lngInput, t)
    : {};
  // Combined message for the parent form (blocks submit); the inputs below
  // each show only their own error.
  // Valid manual coordinates are committed to the form after a short debounce
  // plus an address lookup. Until then the form still holds the previous
  // location, so report that as a blocking error rather than letting a save
  // go through with stale coordinates.
  const hasInput = latInput.trim() !== "" && lngInput.trim() !== "";
  const pendingCommit =
    showCoordinateInputs &&
    hasInput &&
    !coordErrors.lat &&
    !coordErrors.lng &&
    (value?.latitude !== parseFloat(latInput) ||
      value?.longitude !== parseFloat(lngInput));
  const coordError =
    coordErrors.lat ??
    coordErrors.lng ??
    (pendingCommit
      ? t(
          "locationPicker.locationUpdating",
          "Location is still updating, please wait",
        )
      : undefined);

  useEffect(() => {
    onCoordinateErrorChange?.(coordError);
  }, [coordError, onCoordinateErrorChange]);

  useEffect(() => {
    if (!showCoordinateInputs) return;
    if (value?.latitude === undefined || value?.longitude === undefined) {
      setLatInput("");
      setLngInput("");
      return;
    }
    setLatInput((prev) =>
      parseFloat(prev) === value.latitude ? prev : String(value.latitude),
    );
    setLngInput((prev) =>
      parseFloat(prev) === value.longitude ? prev : String(value.longitude),
    );
  }, [showCoordinateInputs, value?.latitude, value?.longitude]);

  useEffect(() => () => window.clearTimeout(coordTimeout.current), []);

  const handleCoordinateInput = (nextLat: string, nextLng: string) => {
    // Validate on change: a field shows its error as soon as it is edited.
    if (nextLat !== latInput) setLatTouched(true);
    if (nextLng !== lngInput) setLngTouched(true);
    setLatInput(nextLat);
    setLngInput(nextLng);
    window.clearTimeout(coordTimeout.current);

    if (!nextLat.trim() && !nextLng.trim()) {
      if (value) handleClear();
      return;
    }
    {
      const errs = getCoordinateErrors(nextLat, nextLng, t);
      if (errs.lat || errs.lng) return;
    }

    const lat = parseFloat(nextLat);
    const lng = parseFloat(nextLng);
    if (value?.latitude === lat && value?.longitude === lng) return;

    coordTimeout.current = setTimeout(() => {
      handleMapClick({ lat, lng });
    }, 600);
  };

  const coordinateInputClass = `block w-full px-3 py-2 border rounded-lg text-sm placeholder:text-muted-foreground focus:outline-none transition-all text-foreground ${
    coordinatesReadOnly
      ? "bg-muted cursor-default"
      : "bg-background focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
  }`;
  const showLatError = Boolean(coordErrors.lat && (latTouched || error));
  const showLngError = Boolean(coordErrors.lng && (lngTouched || error));
  // Don't repeat a coordinate message in the generic error box.
  const boxError =
    error && error !== coordErrors.lat && error !== coordErrors.lng
      ? error
      : geoError;

  const reverseAndSetLatLong = async () => {
    if (value?.latitude && value.longitude) {
      setIsLoading(true);

      const addressData = await reverseGeocode(
        value?.latitude,
        value?.longitude,
        isGoogle,
      );

      const locationData: LocationData = {
        latitude: value.latitude,
        longitude: value.longitude,
        ...addressData,
      };

      setGISData(locationData.gis);
      onChange(locationData);
      setMapCenter([value.latitude, value.longitude]);
      setIsLoading(false);
    }
  };

  // Look up coordinates that arrive from outside (initial value, search pick).
  // Skip ones this picker just looked up itself (map click, current location),
  // which would otherwise repeat the request.
  useEffect(() => {
    if (value?.latitude && value.longitude) {
      const key = coordKey(value.latitude, value.longitude);
      if (lookedUpRef.current === key) return;
      lookedUpRef.current = key;
      reverseAndSetLatLong();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value?.latitude, value?.longitude]);

  return (
    <div className="space-y-3">
      {label && (
        <label className="block text-sm font-medium text-foreground">
          {label}
          {required && <span className="text-red-500 ms-1">*</span>}
        </label>
      )}

      {/* Controls */}
      <div className="flex items-center gap-2 sm:gap-3">
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={handleGetCurrentLocation}
          disabled={isLoading}
          className="h-8 px-2 text-xs sm:h-9 sm:px-4 sm:text-sm"
          icon={
            isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Navigation className="w-4 h-4" />
            )
          }
        >
          {isLoading
            ? t("locationPicker.gettingLocation")
            : t("locationPicker.getCurrentLocation")}
        </Button>

        {value && (
          <Button
            type="button"
            variant="ghost"
            size="lg"
            onClick={handleClear}
            className="text-muted-foreground text-red-500 hover:text-red-600 hover:bg-red-50 h-8 px-2 text-xs sm:h-9 sm:px-4 sm:text-sm"
            icon={<X className="w-4 h-4" />}
          >
            {t("locationPicker.clear")}
          </Button>
        )}
      </div>

      {showCoordinateInputs && (
        <div className="space-y-1">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="location-picker-latitude"
                className="block text-xs font-medium text-foreground mb-1"
              >
                {t("locationPicker.latitude", "Latitude")}
              </label>
              <input
                id="location-picker-latitude"
                type="text"
                inputMode="decimal"
                value={latInput}
                onChange={(e) =>
                  handleCoordinateInput(e.target.value, lngInput)
                }
                onBlur={() => setLatTouched(true)}
                placeholder="25.204849"
                aria-invalid={showLatError}
                readOnly={coordinatesReadOnly}
                className={`${coordinateInputClass} ${showLatError ? "border-red-500" : "border-border"}`}
              />
              {showLatError && (
                <p className="mt-1 text-xs text-red-600">{coordErrors.lat}</p>
              )}
            </div>
            <div>
              <label
                htmlFor="location-picker-longitude"
                className="block text-xs font-medium text-foreground mb-1"
              >
                {t("locationPicker.longitude", "Longitude")}
              </label>
              <input
                id="location-picker-longitude"
                type="text"
                inputMode="decimal"
                value={lngInput}
                onChange={(e) =>
                  handleCoordinateInput(latInput, e.target.value)
                }
                onBlur={() => setLngTouched(true)}
                placeholder="55.270782"
                aria-invalid={showLngError}
                readOnly={coordinatesReadOnly}
                className={`${coordinateInputClass} ${showLngError ? "border-red-500" : "border-border"}`}
              />
              {showLngError && (
                <p className="mt-1 text-xs text-red-600">{coordErrors.lng}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Map */}
      <div
        className={`relative ${isExpanded ? "h-[500px]" : "h-64"} rounded-lg overflow-hidden border group transition-all duration-300`}
        style={{
          border:
            !GISData?.isInsideBoundary && GISData !== null && ENABLE_GIS
              ? "2px solid red"
              : "",
        }}
      >
        {/* Controls are positioned clear of the search box (top) and the
            expand button (bottom right). */}
        <MapSwitch
          google={
            <GoogleBaseMap
              defaultCenter={{
                lat: (mapCenter || defaultCenter)[0],
                lng: (mapCenter || defaultCenter)[1],
              }}
              defaultZoom={mapCenter ? 15 : defaultZoom}
              controls
              zoomControlOptions={{ position: ControlPosition.RIGHT_CENTER }}
              streetViewControlOptions={{ position: ControlPosition.RIGHT_TOP }}
              mapTypeControlOptions={{ position: ControlPosition.BOTTOM_LEFT }}
              onClick={(e) => {
                const latLng = e.detail.latLng;
                if (latLng)
                  handleMapClick({ lat: latLng.lat, lng: latLng.lng });
              }}
            >
              <GoogleMapCenterUpdater center={mapCenter} />
              {/* The configured center loads after the map mounts; move there while
                  nothing is picked yet. */}
              <GoogleMapCenterUpdater
                center={mapCenter ? null : defaultCenter}
                zoom={defaultZoom}
              />
              {value?.latitude && value?.longitude && (
                <AdvancedMarker
                  position={{ lat: value.latitude, lng: value.longitude }}
                />
              )}
            </GoogleBaseMap>
          }
          osm={
            <>
              <MapContainer
                center={mapCenter || defaultCenter}
                zoom={mapCenter ? 15 : defaultZoom}
                className={"h-full w-full z-0"}
                style={{ height: "100%", width: "100%" }}
                zoomControl={false}
              >
                <BaseMapLayer />
                <MapClickHandler onLocationSelect={handleMapClick} />
                <MapCenterUpdater center={mapCenter} />
                <MapCenterUpdater
                  center={mapCenter ? null : defaultCenter}
                  zoom={defaultZoom}
                />
                <ZoomControl position={"bottomleft"} />

                {value?.latitude && value?.longitude && (
                  <Marker
                    position={[value.latitude, value.longitude]}
                    icon={defaultIcon}
                  />
                )}
              </MapContainer>
            </>
          }
        />

        {/* Search Overlay (Settings → Map configuration → Map search) */}
        {searchEnabled && (
          <div className="absolute top-3 left-3 right-3 z-1" ref={searchRef}>
            <div className="relative shadow-lg max-w-md mx-auto">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-4 w-4 text-gray-400" />
              </span>
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={onSearchChange}
                onFocus={() =>
                  searchQuery.length >= 3 && setShowSuggestions(true)
                }
                className="block w-full pl-9 pr-3 py-2 bg-background border border-border rounded-lg text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-sm text-foreground"
                placeholder={t("locationPicker.searchAddress")}
              />
              {isSearching && (
                <span className="absolute inset-y-0 right-0 pr-3 flex items-center">
                  <Loader2 className="h-4 w-4 animate-spin text-gray-400" />
                </span>
              )}
            </div>

            {showSuggestions && suggestions.length > 0 && (
              <div className="absolute z-11 mt-1 w-full max-w-md left-1/2 -translate-x-1/2 bg-white rounded-lg shadow-xl border border-gray-100 overflow-hidden max-h-60 overflow-y-auto">
                {suggestions.map((suggestion, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => handleSelectSuggestion(suggestion)}
                    className="w-full text-left px-4 py-2.5 text-sm hover:bg-blue-50 focus:bg-blue-50 focus:outline-none border-b border-gray-50 last:border-0 transition-colors"
                  >
                    <p className="font-medium text-gray-900 truncate">
                      {suggestion.label}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Expand Button Overlay */}
        {onToggleExpand && (
          <button
            type="button"
            onClick={onToggleExpand}
            className="absolute bottom-3 right-3 z-[1000] p-1.5 bg-white/90 backdrop-blur-sm border border-gray-200 rounded-lg shadow-md hover:bg-white transition-all text-gray-600 hover:text-blue-600"
            title={
              isExpanded
                ? t("locationPicker.collapseMap")
                : t("locationPicker.expandMap")
            }
          >
            {isExpanded ? (
              <Minimize2 className="w-5 h-5" />
            ) : (
              <Maximize2 className="w-5 h-5" />
            )}
          </button>
        )}

        {isLoading && (
          <div className="absolute inset-0 bg-white/40 backdrop-blur-[1px] z-[1001] flex items-center justify-center">
            <div className="bg-white px-4 py-2 rounded-full shadow-lg border border-gray-100 flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
              <span className="text-sm font-medium text-gray-700">
                {t("locationPicker.updating")}
              </span>
            </div>
          </div>
        )}
      </div>

      <p className="text-[10px] text-gray-400 font-medium italic">
        * {t("locationPicker.clickMapHint")}
      </p>

      {/* Location Details */}
      {value && (
        <div className="bg-gray-50 rounded-lg p-4 space-y-2">
          <div className="flex items-start gap-2">
            <MapPin className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900">
                {value?.latitude}, {value?.longitude}
              </p>
              {value.address && (
                <p className="text-sm text-gray-600 mt-1 break-words">
                  {value.address}
                </p>
              )}
            </div>
          </div>

          {(value.city || value.state || value.country) && !ENABLE_GIS && (
            <div className="grid grid-cols-2 gap-2 text-xs text-gray-500 mt-2 pt-2 border-t border-gray-200">
              {value.city && (
                <div>
                  <span className="font-medium">
                    {t("locationPicker.city")}:
                  </span>{" "}
                  {value.city}
                </div>
              )}
              {value.state && (
                <div>
                  <span className="font-medium">
                    {t("locationPicker.state")}:
                  </span>{" "}
                  {value.state}
                </div>
              )}
              {value.country && (
                <div>
                  <span className="font-medium">
                    {t("locationPicker.country")}:
                  </span>{" "}
                  {value.country}
                </div>
              )}
              {value.postal_code && (
                <div>
                  <span className="font-medium">
                    {t("locationPicker.postalCode")}:
                  </span>{" "}
                  {value.postal_code}
                </div>
              )}
            </div>
          )}
          {ENABLE_GIS && (
            <div className="grid grid-cols-2 gap-2 text-xs text-gray-500 mt-2 pt-2 border-t border-gray-200">
              {GISData?.district_name && (
                <div>
                  <span className="font-medium">
                    {t("locationPicker.district")}:
                  </span>{" "}
                  {GISData?.district_name}
                </div>
              )}
              {GISData?.municipality_name && (
                <div>
                  <span className="font-medium">
                    {t("locationPicker.municipality")}:
                  </span>{" "}
                  {GISData?.municipality_name}
                </div>
              )}
              {GISData?.street_fullname && (
                <div>
                  <span className="font-medium">
                    {t("locationPicker.street")}:
                  </span>{" "}
                  {GISData?.street_fullname}
                </div>
              )}
              {GISData?.plan_no && (
                <div>
                  <span className="font-medium">
                    {t("locationPicker.planNo")}:
                  </span>{" "}
                  {GISData?.plan_no}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Errors */}
      {boxError && (
        <div className="flex items-center gap-2 p-2 px-3 bg-red-50 border border-red-100 rounded-lg text-[11px] text-red-600 animate-in fade-in slide-in-from-top-1">
          <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
          <span>{boxError}</span>
        </div>
      )}
    </div>
  );
}
