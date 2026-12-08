"use client";

import { useState, type FormEvent } from "react";
import {
  Button,
  Modal,
  Select,
  Textarea,
  useToast,
} from "@/components/ui";
import { moderationApi } from "@/lib/api/moderation";
import { reportFormSchema } from "@/lib/validators/listing";
import type { ReportCategory } from "@/types/api";

export interface ReportModalProps {
  open: boolean;
  onClose: () => void;
  reportedListingId?: string;
  reportedUserId?: string;
  targetLabel?: string;
}

const REPORT_CATEGORY_OPTIONS: Array<{ value: ReportCategory; label: string }> = [
  { value: "PROHIBITED_ITEM", label: "Prohibited or unsafe item" },
  { value: "SUSPECTED_FRAUD", label: "Suspected scam or fraud" },
  { value: "HARASSMENT", label: "Harassment or abusive behaviour" },
  { value: "NO_SHOW", label: "No-show at scheduled handoff" },
];

export function ReportModal({
  open,
  onClose,
  reportedListingId,
  reportedUserId,
  targetLabel = "this listing",
}: ReportModalProps) {
  const { showToast } = useToast();
  const [category, setCategory] = useState<ReportCategory>("PROHIBITED_ITEM");
  const [explanation, setExplanation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const parsed = reportFormSchema.safeParse({ category, explanation });
    if (!parsed.success) {
      setError(
        parsed.error.issues[0]?.message ??
          "Explanation must be at least 20 characters",
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await moderationApi.submitReport({
        reportedListingId,
        reportedUserId,
        category: parsed.data.category,
        explanation: parsed.data.explanation,
      });
      showToast(
        "Report submitted. Our moderation team will review it shortly.",
        "success",
      );
      setExplanation("");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit report");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Report a concern"
      description={`Help keep PassItOn neighbourly and safe by sharing details about ${targetLabel}.`}
    >
      {error && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-status-danger-line bg-status-danger-bg px-3.5 py-2.5 text-xs font-medium text-danger"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <Select
          label="Reason"
          required
          value={category}
          onChange={(e) => setCategory(e.target.value as ReportCategory)}
          options={REPORT_CATEGORY_OPTIONS}
        />

        <Textarea
          label="What happened?"
          required
          placeholder="Please describe the concern in at least 20 characters..."
          hint={`${explanation.trim().length}/20 minimum characters`}
          value={explanation}
          onChange={(e) => setExplanation(e.target.value)}
        />

        <div className="mt-5 flex justify-end gap-2.5">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" isLoading={isSubmitting}>
            Submit report
          </Button>
        </div>
      </form>
    </Modal>
  );
}
