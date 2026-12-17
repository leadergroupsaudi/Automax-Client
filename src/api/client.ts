import i18n from "@/i18n";
import axios, { type InternalAxiosRequestConfig } from "axios";
import { apiActivity } from "@/lib/apiActivity";

// Runtime config from window.APP_CONFIG (set by docker-entrypoint.sh)
// Falls back to import.meta.env for local development, then to default
declare global {
  interface Window {
    APP_CONFIG?: {
      API_URL?: string;
      WS_URL?: string;
      BASE_PATH?: string;
      LOGIN_REGULAR?: string;
      LOGIN_LDAP?: string;
      LOGIN_SSO?: string;
      DISABLE_AUTO_LOCATION_RETRIEVAL?: string;
      CLIENT?: string;
      CTI_PROVIDER?: string;
      SIP_PASSWORD?: string;
      ENABLE_GIS?: string;
      ENABLE_WORKFLOW_CODE?: string;
      ENABLE_CODE_FIELD?: string;
      USER_PHONE_REQUIRED?: string;
      SESSION_TIMEOUT_MINUTES?: string;
      APP_VERSION?: string;
      ENABLE_SIGNUP?: string;
      NEARBY_INCIDENT_RADIUS_METERS?: string;
      GOOGLE_MAPS_API_KEY?: string;
      GOOGLE_MAPS_MAP_ID?: string;
      OSRM_URL?: string;
      ENABLE_KPI_BULK_IMPORT?: string;
      INCIDENT_CONTENT_MAX_LENGTH?: string;
      INCIDENT_CALLER_NUMBER_EDITABLE?: string;
    };
  }
}

// KPI bulk import buttons (Dictionary, Metrics, Targets). On unless set to
// "false" (runtime config.js first, then the build-time env).
export const KPI_BULK_IMPORT_ENABLED =
  String(
    window.APP_CONFIG?.ENABLE_KPI_BULK_IMPORT ??
      import.meta.env.VITE_ENABLE_KPI_BULK_IMPORT ??
      "true",
  ).toLowerCase() !== "false";

export const API_URL =
  window.APP_CONFIG?.API_URL ||
  import.meta.env.VITE_API_URL ||
  "http://localhost:8080/api/v1";

export const apiClient = axios.create({
  baseURL: API_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Flag to prevent multiple refresh attempts
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (_value?: unknown) => void;
  reject: (_reason?: unknown) => void;
}> = [];

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

// Flag to prevent interceptor from running during logout
let isLoggingOut = false;

export const setLoggingOut = (value: boolean) => {
  isLoggingOut = value;
};

const redirectToLogin = () => {
  // Clear all auth-related storage
  localStorage.removeItem("token");
  localStorage.removeItem("refreshToken");
  localStorage.removeItem("user");
  localStorage.removeItem("auth-storage"); // Clear zustand persisted auth state

  if (!window.location.pathname.includes("/login")) {
    window.location.href = "/login";
  }
};

apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // If no config or error is not 401 or request already retried, reject
    if (
      !originalRequest ||
      error.response?.status !== 401 ||
      originalRequest._retry
    ) {
      return Promise.reject(error);
    }

    // If we're logging out, don't try to refresh - just reject
    if (isLoggingOut) {
      return Promise.reject(error);
    }

    // If this is the logout request failing, don't try to refresh
    if (originalRequest.url?.includes("/auth/logout")) {
      return Promise.reject(error);
    }

    // AD login 401s are credential/OTP failures, not an expired session —
    // replaying them would also spend another OTP attempt.
    if (originalRequest.url?.includes("/ldap/login")) {
      return Promise.reject(error);
    }

    // Nafath login 401s mean the login request expired, not the session.
    if (originalRequest.url?.includes("/auth/nafath/")) {
      return Promise.reject(error);
    }

    // If this is the refresh token request itself failing, redirect to login
    if (originalRequest.url?.includes("/auth/refresh")) {
      redirectToLogin();
      return Promise.reject(error);
    }

    // If already refreshing, queue this request
    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        failedQueue.push({ resolve, reject });
      })
        .then((token) => {
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return apiClient(originalRequest);
        })
        .catch((err) => {
          return Promise.reject(err);
        });
    }

    originalRequest._retry = true;
    isRefreshing = true;

    const refreshToken = localStorage.getItem("refreshToken");

    if (!refreshToken) {
      isRefreshing = false;
      redirectToLogin();
      return Promise.reject(error);
    }

    try {
      const rememberMe = localStorage.getItem("rememberMe") === "true";
      const response = await axios.post(`${API_URL}/auth/refresh`, {
        refresh_token: refreshToken,
        remember_me: rememberMe,
      });

      const { token, refresh_token } = response.data.data;

      localStorage.setItem("token", token);
      if (refresh_token) {
        localStorage.setItem("refreshToken", refresh_token);
      }

      apiClient.defaults.headers.common.Authorization = `Bearer ${token}`;
      originalRequest.headers.Authorization = `Bearer ${token}`;

      processQueue(null, token);

      return apiClient(originalRequest);
    } catch (refreshError) {
      processQueue(refreshError, null);
      redirectToLogin();
      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  },
);

apiClient.interceptors.request.use(
  (config) => {
    config.headers["Accept-Language"] = i18n.language;
    return config;
  },
  (error) => Promise.reject(error),
);

type EoTrackedConfig = InternalAxiosRequestConfig & { _inFlight?: number };

const finishTracked = (config: EoTrackedConfig | undefined) => {
  if (config?._inFlight) {
    config._inFlight -= 1;
    apiActivity.end();
  }
};

apiClient.interceptors.request.use((config: EoTrackedConfig) => {
  config._inFlight = (config._inFlight ?? 0) + 1;
  apiActivity.start();
  return config;
});

apiClient.interceptors.response.use(
  (response) => {
    finishTracked(response.config as EoTrackedConfig);
    return response;
  },
  (error) => {
    finishTracked(error?.config as EoTrackedConfig | undefined);
    return Promise.reject(error);
  },
);

export default apiClient;
