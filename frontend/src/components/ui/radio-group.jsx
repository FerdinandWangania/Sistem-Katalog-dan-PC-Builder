"use client";

import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group";
import { Radio as RadioPrimitive } from "@base-ui/react/radio";
import { cn } from "@/lib/utils";

/**
 * RadioGroup + Radio ala shadcn di atas Base UI.
 * Radio dirender sebagai kartu pilihan: seluruh area kartu bisa diklik,
 * indikator bulat di kiri, konten bebas di kanan.
 */
export const RadioGroup = ({ className, ...props }) => (
  <RadioGroupPrimitive
    className={cn("flex flex-col gap-2", className)}
    data-slot="radio-group"
    {...props}
  />
);

export const Radio = ({ className, children, ...props }) => (
  <RadioPrimitive.Root
    className={cn(
      "group/radio relative flex cursor-pointer select-none items-start gap-3 rounded-2xl border border-border bg-surface px-4 py-3 text-start outline-none transition-colors",
      "data-checked:border-primary data-checked:bg-primary/5",
      "focus-visible:ring-3 focus-visible:ring-primary/30",
      "data-disabled:cursor-not-allowed data-disabled:opacity-60",
      className
    )}
    data-slot="radio"
    {...props}
  >
    <span
      aria-hidden="true"
      className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full border border-border bg-surface transition-colors group-data-checked/radio:border-primary"
    >
      <RadioPrimitive.Indicator className="size-2.5 rounded-full bg-primary" />
    </span>
    <span className="min-w-0 flex-1">{children}</span>
  </RadioPrimitive.Root>
);
