import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { isValidElement } from "react";
import { tv } from "tailwind-variants";
import { cn } from "@/lib/utils";
import { Spinner } from "@/components/ui/spinner";

export const buttonVariants = tv({
  base: [
    "focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive/50 rounded-lg border border-transparent bg-clip-padding text-sm font-medium focus-visible:ring-3 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px [&_svg:not([class*='size-'])]:size-4 group/button relative inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap outline-none transition-transform disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
    "data-disabled:pointer-events-none data-disabled:opacity-50",
    "aria-disabled:pointer-events-none aria-disabled:opacity-50",
    "data-[state=loading]:pointer-events-none",
  ],
  defaultVariants: {
    clickEffect: true,
    pill: true,
    size: "md",
    variant: "default",
  },
  variants: {
    clickEffect: {
      true: "active:not-aria-[haspopup]:scale-[0.98]",
    },
    pill: {
      true: "rounded-full",
    },
    size: {
      /** shadcn/ui's name for `md`. */
      default: "h-8 gap-1.5 px-3.5 has-data-[icon=inline-end]:pe-2.5 has-data-[icon=inline-start]:ps-2.5",
      /** shadcn/ui's name for `icon-md`. */
      icon: "size-8",
      "icon-lg": "size-9",
      "icon-md": "size-8",
      "icon-sm": "size-7 rounded-[min(var(--radius-md),12px)] in-data-[slot=button-group]:rounded-lg",
      "icon-xl":
        "size-10 [&_svg:not([class*='size-'])]:size-5",
      "icon-xs": "size-6 rounded-[min(var(--radius-md),10px)] in-data-[slot=button-group]:rounded-lg [&_svg:not([class*='size-'])]:size-3",
      lg: "h-9 gap-1.5 px-4 has-data-[icon=inline-end]:pe-2.5 has-data-[icon=inline-start]:ps-2.5",
      md: "h-8 gap-1.5 px-3.5 has-data-[icon=inline-end]:pe-2.5 has-data-[icon=inline-start]:ps-2.5",
      sm: "h-7 gap-1 rounded-[min(var(--radius-md),12px)] px-3 text-[0.8rem] in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pe-2 has-data-[icon=inline-start]:ps-2 [&_svg:not([class*='size-'])]:size-3.5",
      xl: "gap-1.5 has-data-[icon=inline-end]:pe-3 has-data-[icon=inline-start]:ps-3 h-10 px-5 text-base",
      xs: "h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2.5 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pe-1.5 has-data-[icon=inline-start]:ps-1.5 [&_svg:not([class*='size-'])]:size-3",
    },
    variant: {
      default: "bg-primary text-primary-foreground hover:bg-primary/80",
      accent: "bg-accent text-primary-foreground hover:brightness-95",
      cta: "bg-primary text-primary-foreground hover:brightness-95",
      destructive: "bg-destructive/10 hover:bg-destructive/20 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40 dark:bg-destructive/20 text-destructive focus-visible:border-destructive/40 dark:hover:bg-destructive/30",
      ghost: "hover:bg-subtle hover:text-foreground dark:hover:bg-subtle/50 aria-expanded:bg-subtle aria-expanded:text-foreground",
      link: "text-primary underline-offset-4 hover:underline",
      outline: "border-border bg-background hover:bg-subtle hover:text-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 aria-expanded:bg-subtle aria-expanded:text-foreground",
      secondary: "bg-btn-secondary text-ink hover:brightness-95 aria-expanded:bg-btn-secondary aria-expanded:text-ink",
    },
  },
  compoundVariants: [{ pill: true, class: "rounded-full" }],
});

export const Button = (props) => {
  const {
    variant = "default",
    size = "md",
    clickEffect = true,
    pill,
    isLoading = false,
    type = "button",
    disabled = false,
    className,
    children,
    ...rest
  } = props;
  // Rendered as a link (`render={<a href="…" />}`, `nativeButton={false}`),
  // it stays a link: Base UI gives a non-native button `role="button"`, and
  // `type` is a native button's.
  const link =
    isValidElement(rest.render) &&
    rest.render.props.href !== undefined;

  return (
    <ButtonPrimitive
      className={cn(
        buttonVariants({ clickEffect, pill, size, variant }),
        className
      )}
      data-pill={pill || undefined}
      data-size={size}
      data-slot="button"
      data-state={isLoading ? "loading" : "idle"}
      data-variant={variant}
      disabled={disabled || isLoading}
      type={rest.nativeButton === false ? undefined : type}
      {...rest}
      {...(link ? { role: rest.role } : null)}
      aria-busy={isLoading || undefined}
    >
      {isLoading ? (
        <>
          <span aria-hidden className="invisible">
            {children}
          </span>
          <span className="sr-only">{children}</span>
          <span className="absolute inset-0 flex items-center justify-center">
            <Spinner aria-hidden />
          </span>
        </>
      ) : (
        children
      )}
    </ButtonPrimitive>
  );
};
