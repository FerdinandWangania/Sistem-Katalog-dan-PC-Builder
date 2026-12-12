import { Button as UiButton, buttonVariants } from './ui/button';
import { cn } from '@/lib/utils';

// Buyer-facing wrapper di atas ui/button (shadcn/Base UI).
// Varian lama tetap dipakai halaman buyer, tetapi dirender oleh primitive ui.
const VARIANT_MAP = {
  primary: 'accent',
  secondary: 'secondary',
  cta: 'cta',
  danger: 'destructive',
};

function mapVariant(variant) {
  return VARIANT_MAP[variant] || variant;
}

function mapSize(size) {
  return size === 'sm' ? 'sm' : 'xl';
}

export function btnClasses(variant = 'primary', size, extra = '') {
  return cn(
    buttonVariants({
      variant: mapVariant(variant),
      size: mapSize(size),
      pill: true,
    }),
    'min-h-11',
    extra,
  );
}

export function Button({ variant = 'primary', size, className, children, ...props }) {
  return (
    <UiButton
      variant={mapVariant(variant)}
      size={mapSize(size)}
      pill
      className={cn('min-h-11', className)}
      {...props}
    >
      {children}
    </UiButton>
  );
}
