"use client";

import { useTranslations } from "next-intl";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { LogOut } from "@/lib/icons/icons";
import { useLogout } from "@/server-states/hooks/use-auth";
import { SidebarNav } from "./sidebar-nav";

interface MobileNavProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Mobile navigation drawer.
 *
 * Built on the Sheet primitive, which already handles focus trapping, escape
 * to close, scroll locking and the overlay — so none of that is hand-rolled.
 * `side="start"` follows the writing direction, so it slides in from the right
 * in RTL locales.
 */
export function MobileNav({ open, onOpenChange }: MobileNavProps) {
  const t = useTranslations("layout.sidebar");
  const logout = useLogout();

  const close = () => onOpenChange(false);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="w-72 p-0 rtl:right-0 rtl:left-auto">
        <SheetHeader className="h-16 flex-row items-center gap-2 border-b border-border/40 px-4">
          <div className="h-8 w-8 shrink-0 rounded-md bg-primary" aria-hidden="true" />
          <SheetTitle className="truncate">{t("navigationLabel")}</SheetTitle>
        </SheetHeader>

        <SidebarNav onNavigate={close} />

        <div className="border-t border-border/40 p-2">
          <Button
            variant="ghost"
            onClick={() => {
              close();
              logout();
            }}
            className="w-full justify-start gap-3 text-muted-foreground hover:text-foreground"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span className="truncate">{t("logout")}</span>
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export default MobileNav;
