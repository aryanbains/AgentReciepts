import type { InputHTMLAttributes } from "react";
import { cn } from "../../lib/utils";

export function Input({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "w-full rounded-lg border border-border bg-panel px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary",
        className,
      )}
      {...props}
    />
  );
}
