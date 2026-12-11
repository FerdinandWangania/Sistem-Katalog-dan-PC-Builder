import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import { X } from 'lucide-react';
import { DialogOverlay, DialogPortal, DialogTitle } from './ui/dialog';

export function Modal({
  open,
  title,
  children,
  footer,
  onClose,
  headerless = false,
  panelClassName = '',
  maxWidthClassName = 'max-w-[560px]',
}) {
  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose?.();
      }}
    >
      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Popup
          className={`fixed left-1/2 top-1/2 z-[100] flex max-h-[90vh] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[20px] bg-surface text-ink shadow-[0_24px_70px_-50px_rgba(23,20,39,0.55)] ${maxWidthClassName} ${panelClassName}`}
          onClick={(event) => event.stopPropagation()}
          data-slot="modal"
        >
          {!headerless && (
            <div className="flex items-center justify-between gap-3 border-b border-border px-6 py-4">
              <DialogTitle className="m-0 text-[1.2rem] font-extrabold text-ink">{title}</DialogTitle>
              <DialogPrimitive.Close
                aria-label="Tutup"
                className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-secondary transition hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
              >
                <X className="size-5" />
              </DialogPrimitive.Close>
            </div>
          )}

          {headerless && (
            <DialogPrimitive.Close
              aria-label="Tutup"
              className="absolute right-4 top-4 z-10 inline-flex size-8 items-center justify-center rounded-full text-secondary transition hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
            >
              <X className="size-5" />
            </DialogPrimitive.Close>
          )}

          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">{children}</div>

          {footer && (
            <div className="flex flex-wrap justify-end gap-3 border-t border-border px-6 py-4">
              {footer}
            </div>
          )}
        </DialogPrimitive.Popup>
      </DialogPortal>
    </DialogPrimitive.Root>
  );
}
