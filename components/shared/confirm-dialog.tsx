"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/tailwind-utils/utils";

export interface ConfirmOptions {
  title: string;
  description?: string;
  confirmLabel: string;
  cancelLabel: string;
  /** Styles the confirm button as destructive. Use for anything irreversible. */
  destructive?: boolean;
}

/**
 * `window.confirm`, but accessible and themeable.
 *
 * Returns a promise, so a caller reads top-to-bottom instead of splitting the
 * action across `onConfirm` callbacks and a piece of `open` state per dialog:
 *
 * ```tsx
 * const { confirm, dialog } = useConfirm();
 *
 * async function handleDelete() {
 *   if (!(await confirm({ title: t("deleteTitle"), ... }))) return;
 *   await deletePost(id);
 * }
 *
 * return <>{dialog}<Button onClick={handleDelete}>…</Button></>;
 * ```
 *
 * Built on Radix's AlertDialog rather than Dialog: an alertdialog traps focus,
 * is announced as an interruption, and cannot be dismissed by clicking outside
 * — all correct for a decision the user must actually make.
 *
 * Note the real `window.confirm` blocks the main thread and, in this
 * environment, would freeze browser automation entirely.
 */
export function useConfirm() {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolverRef = useRef<((value: boolean) => void) | null>(null);

  const confirm = useCallback((next: ConfirmOptions): Promise<boolean> => {
    setOptions(next);
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  const settle = useCallback((result: boolean) => {
    resolverRef.current?.(result);
    resolverRef.current = null;
    setOptions(null);
  }, []);

  const dialog: ReactNode = (
    <AlertDialog
      open={options !== null}
      // Covers Escape and any other close path, so the promise always settles
      // rather than leaving the caller awaiting forever.
      onOpenChange={(open) => {
        if (!open) settle(false);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{options?.title}</AlertDialogTitle>
          {options?.description && (
            <AlertDialogDescription>{options.description}</AlertDialogDescription>
          )}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => settle(false)}>
            {options?.cancelLabel}
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={() => settle(true)}
            className={cn(options?.destructive && buttonVariants({ variant: "destructive" }))}
          >
            {options?.confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  return { confirm, dialog };
}
