import { useState } from "react";
import { History } from "lucide-react";
import { Button } from "@/ui/button";
import {
  Modal,
  ModalHeader,
  ModalTitle,
  ModalDescription,
  ModalBody,
  ModalFooter,
} from "../ui/Modal";
import {
  useKpiBaselineRevisions,
  useRequestBaselineRevision,
  useReviewBaselineRevision,
  useKpiAccess,
} from "../../hooks/useKpi";
import { usePermissions } from "../../hooks/usePermissions";
import { useAuthStore } from "../../stores/authStore";
import { formatBaselinePeriod } from "../../types/kpi";
import { BaselinePeriodPicker } from "./BaselinePeriodPicker";
import type { KpiBaselineRevision, KpiMetric } from "../../types/kpi";
import { Input, Textarea } from "@/components/form";
import { useCalendarDate } from "../../hooks/useCalendarDate";

const statusBadgeClass: Record<KpiBaselineRevision["status"], string> = {
  pending:
    "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  approved:
    "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  rejected: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
};

// "82 (Dec 2025)", or just "82" when no period is recorded.
const baselineLabel = (value: number, period?: string) => {
  const p = formatBaselinePeriod(period);
  return p ? `${value} (${p})` : String(value);
};

const personName = (p?: { first_name: string; last_name: string }) =>
  p ? `${p.first_name} ${p.last_name}`.trim() : "—";

interface Props {
  kpiType: string;
  kpiId: string;
  metric: KpiMetric;
}

// Baseline revisions for a metric whose KPI is approved — the Baseline is
// locked for the cycle, so changing it means requesting a revision that
// another user with kpi:approve approves (the backend enforces both rules).
export function BaselineRevisionPanel({ kpiType, kpiId, metric }: Props) {
  const { showDate } = useCalendarDate();
  const permissions = usePermissions();
  const kpiAccess = useKpiAccess();
  // Role permission and the collaborator role on this KPI must both allow it.
  const canUpdateKpi = () =>
    permissions.canUpdateKpi() && kpiAccess.can(kpiType, kpiId, "edit_kpi");
  const canApproveKpi = () =>
    permissions.canApproveKpi() && kpiAccess.can(kpiType, kpiId, "approve");
  const currentUser = useAuthStore((state) => state.user);
  const { data } = useKpiBaselineRevisions(metric.id);
  const revisions = data?.data ?? [];
  const hasPending = revisions.some((r) => r.status === "pending");

  const requestRevision = useRequestBaselineRevision(metric.id);
  const reviewRevision = useReviewBaselineRevision(kpiType, kpiId, metric.id);

  const [showRequest, setShowRequest] = useState(false);
  const [newValue, setNewValue] = useState("");
  const [newPeriod, setNewPeriod] = useState("");
  const [reason, setReason] = useState("");
  const [review, setReview] = useState<{
    revision: KpiBaselineRevision;
    decision: "approve" | "reject";
  } | null>(null);
  const [reviewComment, setReviewComment] = useState("");

  const newValueNum = Number(newValue);
  const canSubmitRequest =
    newValue.trim() !== "" &&
    Number.isFinite(newValueNum) &&
    (newValueNum !== metric.baseline_value ||
      newPeriod !== (metric.baseline_period ?? "")) &&
    reason.trim() !== "";

  const openRequest = () => {
    setNewValue(String(metric.baseline_value ?? 0));
    setNewPeriod(metric.baseline_period ?? "");
    setReason("");
    setShowRequest(true);
  };

  const submitRequest = async () => {
    await requestRevision.mutateAsync({
      new_value: newValueNum,
      new_period: newPeriod,
      reason: reason.trim(),
    });
    setShowRequest(false);
  };

  const submitReview = async () => {
    if (!review) return;
    await reviewRevision.mutateAsync({
      revisionId: review.revision.id,
      decision: review.decision,
      comment: reviewComment.trim() || undefined,
    });
    setReview(null);
  };

  return (
    <div className="mt-6 rounded-lg border border-slate-200 dark:border-slate-700/60 p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-slate-400" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Baseline Revisions
          </h3>
        </div>
        {canUpdateKpi() && (
          <Button
            size="lg"
            variant="outline"
            disabled={hasPending}
            title={
              hasPending ? "A revision is already awaiting approval" : undefined
            }
            onClick={openRequest}
          >
            Request Baseline Revision
          </Button>
        )}
      </div>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        The Baseline is locked for this cycle. Changes take effect only after
        the revision is approved.
      </p>

      {revisions.length === 0 ? (
        <p className="mt-3 text-sm text-slate-400">No revisions yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-700/60">
          {revisions.map((r) => {
            const canReview =
              r.status === "pending" &&
              canApproveKpi() &&
              r.requested_by_id !== currentUser?.id;
            return (
              <li key={r.id} className="py-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-900 dark:text-white">
                      {baselineLabel(r.old_value, r.old_period)} →{" "}
                      {baselineLabel(r.new_value, r.new_period)}
                    </span>
                    <span
                      className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium capitalize ${statusBadgeClass[r.status]}`}
                    >
                      {r.status}
                    </span>
                  </div>
                  {canReview && (
                    <div className="flex gap-2">
                      <Button
                        size="lg"
                        variant="outline"
                        onClick={() => {
                          setReviewComment("");
                          setReview({ revision: r, decision: "reject" });
                        }}
                      >
                        Reject
                      </Button>
                      <Button
                        size="lg"
                        variant="success"
                        onClick={() => {
                          setReviewComment("");
                          setReview({ revision: r, decision: "approve" });
                        }}
                      >
                        Approve
                      </Button>
                    </div>
                  )}
                </div>
                <p className="mt-1 text-slate-600 dark:text-slate-300">
                  {r.reason}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Requested by {personName(r.requested_by)} on{" "}
                  {showDate(
                    new Date(r.created_at).toLocaleDateString(undefined, {
                      calendar: "gregory",
                    }),
                    r.created_at,
                  )}
                  {r.reviewed_at && (
                    <>
                      {" · "}
                      {r.status === "approved"
                        ? "Approved"
                        : "Rejected"} by {personName(r.reviewed_by)} on{" "}
                      {showDate(
                        new Date(r.reviewed_at).toLocaleDateString(undefined, {
                          calendar: "gregory",
                        }),
                        r.reviewed_at,
                      )}
                    </>
                  )}
                </p>
                {r.review_comment && (
                  <p className="mt-1 text-xs italic text-slate-500 dark:text-slate-400">
                    “{r.review_comment}”
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <Modal isOpen={showRequest} onClose={() => setShowRequest(false)}>
        <ModalHeader>
          <ModalTitle>Request Baseline Revision</ModalTitle>
          <ModalDescription>
            Current baseline for “{metric.name}” is{" "}
            {baselineLabel(metric.baseline_value, metric.baseline_period)}. The
            new value applies only after approval.
          </ModalDescription>
        </ModalHeader>
        <ModalBody className="space-y-4">
          <Input
            label="New Baseline *"
            type="number"
            value={newValue}
            onChange={(e) => setNewValue(e.target.value)}
          />
          <BaselinePeriodPicker
            label="New Baseline Period"
            value={newPeriod}
            onChange={setNewPeriod}
          />
          <Textarea
            label="Reason *"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Why does the baseline need to change?"
          />
        </ModalBody>
        <ModalFooter>
          <Button
            size="xl"
            variant="outline"
            onClick={() => setShowRequest(false)}
          >
            Cancel
          </Button>
          <Button
            size="xl"
            variant="success"
            disabled={!canSubmitRequest}
            loading={requestRevision.isPending}
            onClick={submitRequest}
          >
            Submit for Approval
          </Button>
        </ModalFooter>
      </Modal>

      <Modal isOpen={!!review} onClose={() => setReview(null)}>
        <ModalHeader>
          <ModalTitle>
            {review?.decision === "approve" ? "Approve" : "Reject"} Baseline
            Revision
          </ModalTitle>
          <ModalDescription>
            {review &&
              `Baseline ${baselineLabel(review.revision.old_value, review.revision.old_period)} → ${baselineLabel(review.revision.new_value, review.revision.new_period)}. ${
                review.decision === "approve"
                  ? "The metric's Baseline will be updated."
                  : "The Baseline stays unchanged."
              }`}
          </ModalDescription>
        </ModalHeader>
        <ModalBody>
          <Textarea
            label="Comment"
            rows={2}
            value={reviewComment}
            onChange={(e) => setReviewComment(e.target.value)}
          />
        </ModalBody>
        <ModalFooter>
          <Button size="xl" variant="outline" onClick={() => setReview(null)}>
            Cancel
          </Button>
          <Button
            size="xl"
            variant={review?.decision === "approve" ? "success" : "destructive"}
            loading={reviewRevision.isPending}
            onClick={submitReview}
          >
            {review?.decision === "approve" ? "Approve" : "Reject"}
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  );
}
