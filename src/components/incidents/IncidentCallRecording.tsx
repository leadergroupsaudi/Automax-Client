import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { AlertCircle, Loader2, Mic } from "lucide-react";
import { AudioPlayer } from "@/components/common/AudioPlayer";
import { callLogApi, callRecordingApi } from "@/api/admin";
import { useCalendarDate } from "@/hooks/useCalendarDate";

interface IncidentCallRecordingProps {
  callUuid?: string;
  callLogId?: string;
  hasCallRecording?: boolean;
  callDuration?: number;
}

interface CallLogDetail {
  call_uuid?: string;
  start_at?: string;
  end_at?: string;
  created_at?: string;
  has_recording?: boolean;
  meta?: { duration_seconds?: number };
}

// Mirrors the backend: Cintrix's duration_seconds, else end - start.
const callLogDuration = (cl?: CallLogDetail) => {
  const fromMeta = Number(cl?.meta?.duration_seconds);
  if (fromMeta > 0) return fromMeta;
  if (!cl?.start_at || !cl?.end_at) return undefined;
  const secs = Math.floor(
    (new Date(cl.end_at).getTime() - new Date(cl.start_at).getTime()) / 1000,
  );
  return secs > 0 ? secs : undefined;
};

// The recording arrives shortly after the call ends; poll for it.
const RECORDING_POLL_MS = 10_000;
const RECORDING_WAIT_MS = 3 * 60_000;

const formatDateTime = (dateStr?: string) => {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

const formatDuration = (secs?: number) => {
  if (!secs || secs <= 0) return "—";
  const mins = Math.floor(secs / 60);
  return `${mins}:${(secs % 60).toString().padStart(2, "0")}`;
};

export function IncidentCallRecording({
  callUuid,
  callLogId,
  hasCallRecording,
  callDuration,
}: IncidentCallRecordingProps) {
  const { t } = useTranslation();
  const { showDate } = useCalendarDate();
  // Cintrix's call duration until played, then the recording's real length.
  const [playedDuration, setPlayedDuration] = useState<number>();
  const [waitExpired, setWaitExpired] = useState(false);

  const { data: callLogData, isError } = useQuery({
    queryKey: ["call-logs", "detail", callLogId ?? "none"],
    queryFn: () => callLogApi.getById(callLogId!),
    enabled: !!callLogId,
    staleTime: 5 * 60_000,
    retry: false,
    refetchInterval: (query) => {
      const cl = query.state.data?.data as CallLogDetail | undefined;
      if (hasCallRecording || cl?.has_recording) return false;
      if (waitExpired || query.state.status === "error") return false;
      return RECORDING_POLL_MS;
    },
  });

  const callLog = callLogData?.data as CallLogDetail | undefined;
  const available =
    !!callLogId && (!!hasCallRecording || !!callLog?.has_recording);

  // Give up RECORDING_WAIT_MS after the call ended (or after opening).
  const endAt = callLog?.end_at;
  useEffect(() => {
    if (available || !callLogId) return;
    const endedAt = endAt ? new Date(endAt).getTime() : NaN;
    const remaining = Number.isNaN(endedAt)
      ? RECORDING_WAIT_MS
      : endedAt + RECORDING_WAIT_MS - Date.now();
    // Capped in case end_at is in the future.
    const timer = setTimeout(
      () => setWaitExpired(true),
      Math.min(RECORDING_WAIT_MS, Math.max(0, remaining)),
    );
    return () => clearTimeout(timer);
  }, [available, callLogId, endAt]);

  // No linked call, or the user can't see it in Call History.
  if (!callUuid || !callLogId) return null;

  const waiting = !available && !waitExpired && !isError;
  // callDuration is empty if the incident loaded before the call ended.
  const knownDuration = callDuration || callLogDuration(callLog);

  return (
    <section className="space-y-2">
      <h4 className="flex items-center gap-2 text-sm font-semibold text-[hsl(var(--foreground))]">
        <Mic className="h-4 w-4 text-primary" />
        {t("incidents.callRecording.title")}
      </h4>
      <div className="rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-4 shadow-sm space-y-3">
        <dl className="flex flex-col gap-3 text-xs md:flex-row md:items-start md:gap-8">
          <div className="min-w-0 flex-1">
            <dt className="mb-0.5 text-[hsl(var(--muted-foreground))]">
              {t("incidents.callRecording.callId")}
            </dt>
            <dd className="break-all font-mono text-[hsl(var(--foreground))]">
              {callUuid}
            </dd>
          </div>
          <div className="shrink-0">
            <dt className="mb-0.5 text-[hsl(var(--muted-foreground))]">
              {t("incidents.callRecording.callDate")}
            </dt>
            <dd className="whitespace-nowrap text-[hsl(var(--foreground))]">
              {showDate(
                formatDateTime(callLog?.start_at || callLog?.created_at),
                callLog?.start_at || callLog?.created_at,
                true,
              )}
            </dd>
          </div>
          <div className="shrink-0">
            <dt className="mb-0.5 text-[hsl(var(--muted-foreground))]">
              {t("incidents.callRecording.duration")}
            </dt>
            <dd className="whitespace-nowrap font-mono text-[hsl(var(--foreground))]">
              {formatDuration(playedDuration ?? knownDuration)}
            </dd>
          </div>
        </dl>
        {available ? (
          <AudioPlayer
            getSrc={(activity) =>
              callRecordingApi.requestAccess(callLogId!, activity)
            }
            fileName={`recording-${callUuid}.mp3`}
            initialDuration={knownDuration}
            onDurationChange={(secs) => setPlayedDuration(Math.floor(secs))}
          />
        ) : waiting ? (
          <p
            className="flex items-center gap-2 text-xs text-[hsl(var(--muted-foreground))]"
            role="status"
          >
            <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
            {t("incidents.callRecording.processing")}
          </p>
        ) : (
          <p className="flex items-center gap-2 text-xs text-[hsl(var(--muted-foreground))]">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {t("incidents.callRecording.notAvailable")}
          </p>
        )}
      </div>
    </section>
  );
}
