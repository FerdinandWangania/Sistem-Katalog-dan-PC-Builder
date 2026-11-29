import { cn } from "@/lib/utils";

export const Skeleton = (props) => {
  const { className, ...rest } = props;

  return (
    <div
      className={cn(
        "bg-muted rounded-md animate-pulse motion-reduce:animate-none",
        className
      )}
      data-slot="skeleton"
      {...rest}
    />
  );
};
