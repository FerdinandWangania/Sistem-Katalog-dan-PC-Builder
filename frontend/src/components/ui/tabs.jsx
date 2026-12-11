import { Tabs as TabsPrimitive } from '@base-ui/react/tabs';
import { cn } from '@/lib/utils';

export const Tabs = TabsPrimitive.Root;

export const TabsList = ({ className, ...props }) => (
  <TabsPrimitive.List
    className={cn('flex items-center gap-2 border-b border-border', className)}
    data-slot="tabs-list"
    {...props}
  />
);

export const TabsTab = ({ className, ...props }) => (
  <TabsPrimitive.Tab
    className={cn(
      '-mb-px inline-flex cursor-pointer items-center justify-center border-b-[3px] border-transparent bg-transparent px-2 pb-3 text-[0.85rem] font-extrabold tracking-[0.06em] text-secondary transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 aria-selected:border-primary aria-selected:text-ink',
      className,
    )}
    data-slot="tabs-tab"
    {...props}
  />
);

export const TabsPanel = ({ className, ...props }) => (
  <TabsPrimitive.Panel
    className={cn('outline-none', className)}
    data-slot="tabs-panel"
    {...props}
  />
);
