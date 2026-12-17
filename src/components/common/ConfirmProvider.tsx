import React, {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { ConfirmationModal } from "./ConfirmationModal";

export interface ConfirmOptions {
  /** Body text of the dialog. */
  message: string;
  /** Heading of the dialog. Defaults to "Are you sure?". */
  title?: string;
  /** Label of the confirm button. Defaults to "Confirm". */
  confirmText?: string;
  /** Label of the cancel button. Defaults to "Cancel". */
  cancelText?: string;
  /** Style of the confirm button. Defaults to "destructive". */
  variant?: "default" | "destructive" | "success";
}

type ConfirmFn = (options: ConfirmOptions | string) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

/**
 * Promise-based replacement for `window.confirm()`.
 * Mount once near the app root; call `useConfirm()` anywhere below it.
 */
export const ConfirmProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { t } = useTranslation();
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolverRef = useRef<((value: boolean) => void) | null>(null);

  const confirm = useCallback<ConfirmFn>((input) => {
    // A newer request supersedes one still open: treat the old one as cancelled.
    resolverRef.current?.(false);
    setOptions(typeof input === "string" ? { message: input } : input);
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  const settle = useCallback((value: boolean) => {
    resolverRef.current?.(value);
    resolverRef.current = null;
    setOptions(null);
  }, []);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <ConfirmationModal
        isOpen={options !== null}
        onClose={() => settle(false)}
        onConfirm={() => settle(true)}
        title={options?.title ?? t("common.areYouSure", "Are you sure?")}
        message={options?.message ?? ""}
        confirmText={options?.confirmText ?? t("common.confirm", "Confirm")}
        cancelText={options?.cancelText ?? t("common.cancel", "Cancel")}
        variant={options?.variant ?? "destructive"}
      />
    </ConfirmContext.Provider>
  );
};

/** Returns `confirm(options)` which resolves to true when the user confirms. */
// eslint-disable-next-line react-refresh/only-export-components
export const useConfirm = (): ConfirmFn => {
  const ctx = useContext(ConfirmContext);
  if (!ctx) {
    throw new Error("useConfirm must be used within a ConfirmProvider");
  }
  return ctx;
};
