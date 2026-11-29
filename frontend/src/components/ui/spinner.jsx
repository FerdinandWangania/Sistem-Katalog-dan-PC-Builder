import { Loader2Icon } from "lucide-react";
import { cn } from "@/lib/utils";

export const Spinner = (props) => {
  const { "aria-label": ariaLabel, className, ...rest } = props;

  return (
    <Loader2Icon
      aria-label={ariaLabel ?? "Loading"}
      className={cn(
        "size-4 animate-spin motion-reduce:animate-none",
        className
      )}
      data-slot="spinner"
      role="status"
      {...rest}
    />
  );
};
