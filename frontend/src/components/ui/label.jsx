"use client";;
import { cn } from "@/lib/utils";

export const Label = (props) => {
  const { className, ...rest } = props;

  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: association is via htmlFor or wrapping at the call site
    <label
      className={cn(
        "gap-2 text-sm leading-none font-medium group-data-[disabled=true]:opacity-50 peer-disabled:opacity-50 flex select-none items-center peer-disabled:cursor-not-allowed group-data-[disabled=true]:pointer-events-none",
        // Base UI's Checkbox and Switch are spans, which `peer-disabled` never
        // matches: they mark a disabled state with `data-disabled`.
        "peer-data-disabled:cursor-not-allowed peer-data-disabled:opacity-50",
        className
      )}
      data-slot="label"
      {...rest}
    />
  );
};
