import { Link, useLocation } from 'react-router-dom';
import {
  AudioLines,
  Box,
  Cable,
  Camera,
  CircuitBoard,
  Cpu,
  Fan,
  Gpu,
  HardDrive,
  Headphones,
  Heart,
  Keyboard,
  MemoryStick,
  Monitor,
  Mouse,
  Package,
  Plug,
  Plus,
  Printer,
  Projector,
  Radio,
  ScanLine,
  Server,
  Speaker,
  Tablet,
  Usb,
  Wifi,
} from 'lucide-react';
import { categoryLabel, discountPercent, effectivePrice, formatIDR } from '../lib/catalog.js';

const SPEC_LABELS = {
  socket: 'Socket',
  cores: 'Cores',
  base_clock: 'Base Clock',
  form_factor: 'Form Factor',
  chipset: 'Chipset',
  type: 'Tipe',
  capacity: 'Kapasitas',
  speed: 'Speed',
  wattage_w: 'Wattage',
  tdp: 'TDP',
  length: 'Panjang',
};

const SPEC_ORDER = ['socket', 'cores', 'base_clock', 'form_factor', 'chipset', 'type', 'capacity', 'speed', 'wattage_w', 'tdp', 'length'];

// Lucide glyph per kategori (AGENTS.md: satu library ikon, tanpa SVG mentah).
const CATEGORY_ICONS = {
  cpu: Cpu,
  motherboard: CircuitBoard,
  ram: MemoryStick,
  gpu: Gpu,
  ssd: HardDrive,
  ssd_external: HardDrive,
  harddisk: Server,
  psu: Plug,
  case: Box,
  case_fan: Fan,
  cooler: Fan,
  thermal_paste: Fan,
  monitor: Monitor,
  keyboard: Keyboard,
  mouse: Mouse,
  mousepad: Mouse,
  audio: Headphones,
  speaker: Speaker,
  microphone: AudioLines,
  webcam: Camera,
  camera_streaming: Camera,
  capture_card: Camera,
  drawing_tablet: Tablet,
  network_card: Wifi,
  networking_tools: Radio,
  converter_adapter: Usb,
  cable: Cable,
  flashdisk: Usb,
  memory_card: Usb,
  usb_hub_card_reader: Usb,
  enclosure: Box,
  ups: Plug,
  printer: Printer,
  printer_supply: Printer,
  scanner: ScanLine,
  projector: Projector,
};

function prettyLabel(key) {
  return specLabel(key);
}

// Label spek untuk tabel penuh (diekspor agar halaman detail konsisten).
export function specLabel(key) {
  if (SPEC_LABELS[key]) return SPEC_LABELS[key];
  return key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

// Up to N key specs as label/value rows (matches the design's spec table).
export function specRows(product, max = 3) {
  const specs = product?.specs || {};
  return SPEC_ORDER.filter((k) => specs[k] !== undefined && specs[k] !== '' && specs[k] !== null)
    .slice(0, max)
    .map((k) => ({ label: prettyLabel(k), value: String(specs[k]) }));
}

/** Gambar pengganti saat produk tidak punya foto: ikon kategori + label. */
export function CategoryArt({ category, className = '', compact = false }) {
  const key = String(category || '').toLowerCase();
  const Icon = CATEGORY_ICONS[key] || Package;
  return (
    <div
      className={`flex h-full w-full flex-col items-center justify-center gap-2 bg-subtle text-muted ${className}`}
      aria-hidden="true"
    >
      <Icon className={compact ? 'h-6 w-6' : 'h-10 w-10'} strokeWidth={1.5} />
      {!compact && (
        <span className="px-3 text-center text-[0.72rem] font-bold uppercase tracking-[0.14em]">
          {categoryLabel(category)}
        </span>
      )}
    </div>
  );
}

export function ProductCard({ product, onAdd, wishlisted, onWish, minimal = false }) {
  const location = useLocation();
  if (!product) return null;
  const pct = discountPercent(product);
  const stock = product.stock;
  const label = categoryLabel(product.category);
  const from = `${location.pathname}${location.search}`;

  return (
    <div className="group relative flex h-full flex-col rounded-[20px] border border-border bg-surface text-ink transition-colors focus-within:border-primary hover:border-primary">
      <Link
        to={`/produk/${product._id || product.id}`}
        state={{ from }}
        className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[20px] no-underline outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        aria-label={`Lihat ${product.name}`}
      >
        <div className="relative">
          {pct > 0 && (
            <span className="absolute left-0 top-0 z-[1] rounded-br-xl bg-accent px-2.5 py-1 text-[0.72rem] font-extrabold uppercase tracking-[0.04em] text-surface">
              -{pct}%
            </span>
          )}
          <div className="aspect-[4/3] w-full overflow-hidden bg-surface p-2 max-md:p-1.5">
            {product.image ? (
              <img
                src={product.image}
                alt={product.name}
                loading="lazy"
                className="h-full w-full object-contain mix-blend-multiply"
              />
            ) : (
              <div className="h-full w-full overflow-hidden rounded-xl">
                <CategoryArt category={product.category} compact={minimal} />
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-1.5 px-4 pb-3 pt-3 max-md:px-3 max-md:pb-2.5 max-md:pt-2.5">
          <div className="flex min-w-0 items-center gap-x-1.5 text-[0.68rem] font-extrabold uppercase leading-none tracking-[0.06em] text-secondary">
            <span className="shrink-0">{label}</span>
            {product.brand && (
              <>
                <span className="hidden shrink-0 text-muted md:inline" aria-hidden="true">
                  /
                </span>
                <span className="hidden truncate text-secondary md:inline">{product.brand}</span>
              </>
            )}
          </div>

          <span className="line-clamp-2 text-[0.95rem] font-bold leading-snug text-ink max-md:text-[0.85rem]">
            {product.name}
          </span>

          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            {pct > 0 && <span className="text-[0.8rem] text-muted line-through">{formatIDR(product.price)}</span>}
            <strong className="text-[1.02rem] font-extrabold tracking-[-0.01em] text-ink max-md:text-[0.95rem]">
              {formatIDR(effectivePrice(product))}
            </strong>
          </div>

          {stock !== undefined && stock !== null && (
            <p
              className={`m-0 text-[0.75rem] font-semibold ${
                stock <= 0 ? 'text-danger' : stock < 5 ? 'text-warning' : 'text-muted'
              }`}
            >
              {stock <= 0 ? 'Stok habis' : stock < 5 ? `Stok kritis • sisa ${stock}` : `Stok ${stock}`}
            </p>
          )}

          {!minimal && (
            <dl className="mb-0 mt-auto hidden border-t border-border/70 pt-2 text-[0.76rem] md:block">
              {specRows(product).map((s) => (
                <div key={s.label} className="flex justify-between gap-3 py-[0.14rem]">
                  <dt className="text-muted">{s.label}</dt>
                  <dd className="m-0 text-right font-semibold text-ink">{s.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </Link>

      {onWish && !minimal && (
        <button
          type="button"
          className={`absolute right-2 top-2 z-10 inline-flex size-11 items-center justify-center rounded-full border bg-surface/95 backdrop-blur transition-colors ${
            wishlisted ? 'border-danger text-danger [&>svg]:fill-current' : 'border-border text-muted hover:text-ink'
          }`}
          onClick={() => onWish(product._id || product.id)}
          aria-label={wishlisted ? `Hapus ${product.name} dari wishlist` : `Simpan ${product.name} ke wishlist`}
          aria-pressed={Boolean(wishlisted)}
        >
          <Heart className="h-4 w-4" />
        </button>
      )}

      {onAdd && (
        <div className="px-4 pb-4 max-md:px-3 max-md:pb-3">
          <button
            type="button"
            onClick={() => onAdd(product)}
            disabled={stock !== undefined && stock !== null && stock <= 0}
            className="inline-flex h-11 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-accent px-2 text-[0.72rem] font-extrabold uppercase tracking-[0.03em] text-surface transition hover:brightness-95 active:translate-y-px disabled:pointer-events-none disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Tambah ke Keranjang
          </button>
        </div>
      )}
    </div>
  );
}
