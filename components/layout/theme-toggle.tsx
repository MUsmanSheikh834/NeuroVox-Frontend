"use client";
import { useTheme } from "next-themes";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Sun, Moon, Monitor, Waves } from "@/lib/icons/icons";

const themes = [
  {
    name: "light",
    icon: Sun,
    labelKey: "lightMode",
  },
  {
    name: "dark",
    icon: Moon,
    labelKey: "darkMode",
  },
  {
    name: "ocean",
    icon: Waves,
    labelKey: "oceanMode",
  },
  {
    name: "system",
    icon: Monitor,
    labelKey: "systemMode",
  },
] as const;

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const t = useTranslations("layout.theme");

  const currentTheme = themes.find((option) => option.name === theme) ?? themes[0];
  const CurrentIcon = currentTheme.icon;

  // No TooltipProvider here — it is mounted once in `providers/providers.tsx`.
  // A provider per instance gives each tooltip its own delay timer and hover
  // group, so they open inconsistently across the app.
  return (
    <Tooltip>
      <DropdownMenu>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="h-9 w-9 p-0 transition-colors hover:bg-accent/50"
              aria-label={t("toggleLabel")}
            >
              <CurrentIcon className="h-4 w-4" aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>

        <TooltipContent side="bottom" sideOffset={4}>
          <p className="text-sm">{t("toggleLabel")}</p>
        </TooltipContent>

        <DropdownMenuContent align="end" className="w-36">
          {themes.map((themeOption) => {
            const IconComponent = themeOption.icon;
            return (
              <DropdownMenuItem
                key={themeOption.name}
                onClick={() => setTheme(themeOption.name)}
                className="flex cursor-pointer items-center gap-2"
                // Announces which theme is active to a screen reader, which the
                // icon alone does not.
                aria-current={themeOption.name === theme}
              >
                <IconComponent className="h-4 w-4" aria-hidden="true" />
                <span className="text-sm">{t(themeOption.labelKey)}</span>
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    </Tooltip>
  );
}
