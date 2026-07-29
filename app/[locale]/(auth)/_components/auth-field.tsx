"use client";

import type { ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface AuthFieldProps extends Omit<ComponentProps<typeof Input>, "id"> {
  id: string;
  label: string;
}

/**
 * Label + input pair for the auth forms.
 *
 * Validation is whatever the browser gives us (`required`, `type="email"`,
 * `minLength`) — the auth journey runs against a mock, so there is no schema
 * layer. Wire in a validation library here if you need more.
 */
export function AuthField({ id, label, ...inputProps }: AuthFieldProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} {...inputProps} />
    </div>
  );
}
