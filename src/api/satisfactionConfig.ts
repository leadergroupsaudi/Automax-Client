import client from "./client";
import type { ApiResponse } from "../types";

/** Limits for sending evaluation messages: the config workflow.satisfaction_config. */
export interface SatisfactionLimits {
  max_send_failures: number;
  retry_delay_seconds: number;
  send_timeout_seconds: number;
}

/** Everything stored in the config; a save replaces all of it. */
export interface SatisfactionSettingsValue extends SatisfactionLimits {
  /** Open a complaint and close the incident when the citizen is not satisfied. */
  auto_complaint_creation?: boolean;
}

export interface SatisfactionConfig {
  id: string;
  version: number;
  value: Partial<SatisfactionSettingsValue>;
}

export const SATISFACTION_CONFIG_QUERY_KEY = ["admin", "satisfaction-config"];

export const satisfactionConfigApi = {
  get: async (): Promise<SatisfactionConfig> =>
    (
      await client.get<ApiResponse<SatisfactionConfig>>(
        "/admin/configs/workflow/satisfaction_config",
      )
    ).data.data as SatisfactionConfig,
  save: async (
    config: SatisfactionConfig,
    value: Partial<SatisfactionSettingsValue>,
  ): Promise<void> => {
    await client.put(`/admin/configs/${config.id}`, {
      value,
      version: config.version,
    });
  },
};
