"use client";

import * as React from "react";
import * as SwitchPrimitive from "@radix-ui/react-switch";
import { cn } from "@/lib/utils";

export const Switch = React.forwardRef<
  React.ComponentRef<typeof SwitchPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof SwitchPrimitive.Root> & { size?: "default" | "sm" }
>(({ className, size = "default", ...props }, ref) => (
  <SwitchPrimitive.Root ref={ref} className={cn(
    "inline-flex shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-default disabled:opacity-50 data-[state=checked]:bg-primary data-[state=unchecked]:bg-input",
    size === "sm" ? "h-5 w-9" : "h-6 w-11", className,
  )} {...props}>
    <SwitchPrimitive.Thumb className={cn(
      "pointer-events-none block rounded-full bg-background shadow-sm motion-safe:transition-transform",
      size === "sm" ? "size-4 data-[state=checked]:translate-x-4" : "size-5 data-[state=checked]:translate-x-5",
    )} />
  </SwitchPrimitive.Root>
));
Switch.displayName = SwitchPrimitive.Root.displayName;
