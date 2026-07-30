"use client";

import { useTranslations } from "next-intl";
import { cn } from "@/lib/tailwind-utils/utils";
import { useAuth, useLogout } from "@/server-states/hooks/use-auth";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { LogOut } from "@/lib/icons/icons";

/** "Ada Lovelace" → "AL", "ada@x.com" → "AD", otherwise "U". */
function getInitials(name?: string, email?: string): string {
  const source = name?.trim() || email?.trim();
  if (!source) return "U";

  const [first, second] = source.split(/\s+/);
  if (first && second) return `${first.charAt(0)}${second.charAt(0)}`.toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

export function UserProfile({ className }: { className?: string }) {
  const t = useTranslations("layout.profile");
  const { user, isAuthenticated } = useAuth();
  const logout = useLogout();

  if (!isAuthenticated || !user) return null;

  const initials = getInitials(user.name, user.email);
  const avatarAlt = user.name || user.email;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className={cn(
            "rounded-full transition-all",
            "hover:ring-2 hover:ring-primary/20 hover:ring-offset-2 hover:ring-offset-background",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20",
            className
          )}
          aria-label={t("profileLabel")}
        >
          <Avatar className="h-9 w-9 border border-border/50">
            {user.avatar && <AvatarImage src={user.avatar} alt={avatarAlt} />}
            <AvatarFallback className="text-sm font-semibold">{initials}</AvatarFallback>
          </Avatar>
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent className="w-60" align="end">
        <DropdownMenuLabel className="font-normal">
          <p className="truncate text-sm font-medium">{user.name || t("profile")}</p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
        </DropdownMenuLabel>

        <DropdownMenuSeparator />

        {/* Add profile/settings entries here once those routes exist. */}
        <DropdownMenuItem onClick={logout} className="cursor-pointer text-destructive">
          <LogOut className="me-2 h-4 w-4" />
          {t("logout")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default UserProfile;
