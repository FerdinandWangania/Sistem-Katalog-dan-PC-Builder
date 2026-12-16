import { Toast as ToastPrimitive } from '@base-ui/react/toast';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export const ToastProviderPrimitive = ToastPrimitive.Provider;

export const ToastPortal = ToastPrimitive.Portal;

export const ToastViewport = ({ className, ...props }) => (
  <ToastPrimitive.Viewport
    className={cn(
      'fixed bottom-4 right-4 z-[200] flex w-full max-w-[380px] flex-col gap-2 outline-none max-md:left-4 max-md:right-4 max-md:max-w-none',
      className,
    )}
    data-slot="toast-viewport"
    {...props}
  />
);

export const ToastRoot = ({ toast, className, ...props }) => (
  <ToastPrimitive.Root
    toast={toast}
    className={cn(
      'pointer-events-auto w-full rounded-xl border-l-4 bg-ink px-4 py-3 text-surface shadow-[0_4px_16px_rgba(0,0,0,0.2)]',
      toast?.type === 'error' ? 'border-danger' : 'border-success',
      className,
    )}
    data-slot="toast-root"
    {...props}
  />
);

export const ToastContent = ({ className, ...props }) => (
  <ToastPrimitive.Content
    className={cn('flex items-start gap-3', className)}
    data-slot="toast-content"
    {...props}
  />
);

export const ToastTitle = ({ className, ...props }) => (
  <ToastPrimitive.Title
    className={cn('min-w-0 flex-1 text-[0.9rem] leading-snug', className)}
    data-slot="toast-title"
    {...props}
  />
);

export const ToastDescription = ({ className, ...props }) => (
  <ToastPrimitive.Description
    className={cn('text-[0.8rem] text-subtle', className)}
    data-slot="toast-description"
    {...props}
  />
);

export const ToastClose = ({ className, ...props }) => (
  <ToastPrimitive.Close
    aria-label="Tutup notifikasi"
    className={cn(
      'inline-flex size-6 shrink-0 items-center justify-center rounded-full text-subtle transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60',
      className,
    )}
    data-slot="toast-close"
    {...props}
  >
    <X className="size-4" />
  </ToastPrimitive.Close>
);
