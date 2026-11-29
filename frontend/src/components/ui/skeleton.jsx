import { cn } from "@/lib/utils";

export const Skeleton = (props) => {
  const { className, ...rest } = props;

  return (
    <div
      className={cn(
        "bg-subtle rounded-md animate-pulse motion-reduce:animate-none",
        className
      )}
      data-slot="skeleton"
      {...rest}
    />
  );
};
