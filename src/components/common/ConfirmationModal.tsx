import React from "react";
import { Modal, ModalHeader, ModalTitle, ModalBody, ModalFooter } from "../ui";
import { Button } from "@/ui/button";
import { AlertTriangle } from "lucide-react";

interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?:
    | "default"
    | "destructive"
    | "success"
    | "outline"
    | "secondary"
    | "ghost"
    | "link";
  isLoading?: boolean;
}

export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = "Confirm",
  cancelText = "Cancel",
  variant = "destructive",
  isLoading = false,
}) => {
  return (
    <Modal isOpen={isOpen} onClose={onClose} size="sm">
      <ModalHeader>
        <div className="flex items-center gap-2">
          {variant === "destructive" && (
            <AlertTriangle className="w-5 h-5 text-[hsl(var(--destructive))]" />
          )}
          <ModalTitle>{title}</ModalTitle>
        </div>
      </ModalHeader>
      <ModalBody>
        <p className="text-[hsl(var(--muted-foreground))]">{message}</p>
      </ModalBody>
      <ModalFooter>
        <Button
          size="xl"
          variant="outline"
          onClick={onClose}
          disabled={isLoading}
        >
          {cancelText}
        </Button>
        <Button
          size="xl"
          variant={variant}
          onClick={onConfirm}
          loading={isLoading}
        >
          {confirmText}
        </Button>
      </ModalFooter>
    </Modal>
  );
};
