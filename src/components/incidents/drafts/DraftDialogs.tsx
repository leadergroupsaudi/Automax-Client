import { useTranslation } from "react-i18next";
import {
  Modal,
  ModalBody,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
} from "@/components/ui";
import { Button } from "@/ui/button";

interface LeaveProps {
  isOpen: boolean;
  isSaving: boolean;
  onSave: () => void;
  onDiscard: () => void;
  onStay: () => void;
}

/** "Unsaved changes" dialog: Save as Draft / Discard / Stay on page. */
export function DraftLeaveDialog({
  isOpen,
  isSaving,
  onSave,
  onDiscard,
  onStay,
}: LeaveProps) {
  const { t } = useTranslation();
  return (
    <Modal isOpen={isOpen} onClose={onStay}>
      <ModalHeader>
        <ModalTitle>{t("drafts.leaveTitle", "Unsaved changes")}</ModalTitle>
        <ModalDescription>
          {t("drafts.leaveMessage", "You have unsaved changes.")}
        </ModalDescription>
      </ModalHeader>
      <ModalBody>{null}</ModalBody>
      <ModalFooter className="flex-wrap gap-2">
        <Button
          size="xl"
          variant="outline"
          onClick={onStay}
          disabled={isSaving}
        >
          {t("drafts.stay", "Stay on page")}
        </Button>
        <Button
          size="xl"
          variant="destructive"
          onClick={onDiscard}
          disabled={isSaving}
        >
          {t("drafts.discard", "Discard")}
        </Button>
        <Button size="xl" onClick={onSave} loading={isSaving}>
          {t("drafts.saveAsDraft", "Save as Draft")}
        </Button>
      </ModalFooter>
    </Modal>
  );
}

interface DeleteProps {
  isOpen: boolean;
  isDeleting: boolean;
  draftNumber?: string;
  onConfirm: () => void;
  onClose: () => void;
}

/** Permanent delete confirmation. */
export function DeleteDraftDialog({
  isOpen,
  isDeleting,
  draftNumber,
  onConfirm,
  onClose,
}: DeleteProps) {
  const { t } = useTranslation();
  return (
    <Modal isOpen={isOpen} onClose={onClose} size="sm">
      <ModalHeader>
        <ModalTitle>
          {t("drafts.deleteTitle", "Delete draft")}
          {draftNumber ? ` ${draftNumber}` : ""}
        </ModalTitle>
        <ModalDescription>
          {t(
            "drafts.deleteConfirm",
            "Are you sure you want to delete this draft? This cannot be undone.",
          )}
        </ModalDescription>
      </ModalHeader>
      <ModalBody>{null}</ModalBody>
      <ModalFooter>
        <Button
          size="xl"
          variant="outline"
          onClick={onClose}
          disabled={isDeleting}
        >
          {t("common.cancel")}
        </Button>
        <Button
          size="xl"
          variant="destructive"
          onClick={onConfirm}
          loading={isDeleting}
        >
          {t("drafts.deleteDraft", "Delete Draft")}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
