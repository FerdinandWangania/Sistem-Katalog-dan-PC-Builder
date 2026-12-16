// Static catalog metadata (PRD §8.2: 20 slugs). Used until GET /categories exists (blocked).
export const MAIN_CATEGORIES = [
  { slug: 'CPU', label: 'Processor' },
  { slug: 'Motherboard', label: 'Motherboard' },
  { slug: 'RAM', label: 'Memory' },
  { slug: 'SSD', label: 'SSD' },
  { slug: 'GPU', label: 'Graphics Card' },
  { slug: 'Case', label: 'Case' },
  { slug: 'PSU', label: 'Power Supply' },
];

export const EXTRA_CATEGORIES = [
  'Harddisk',
  'Case Fan',
  'Thermal Paste',
  'Operating System',
  'Sound Card',
  'Network Card',
  'Capture Card',
  'Mouse',
  'Mousepad',
  'Keyboard',
  'Monitor',
];

// Label tampilan untuk slug kategori dari backend/MongoDB (mis. `converter_adapter`).
// Sumber: koleksi `categories` (GET /api/categories). Fallback: slug di-Title Case.
export const CATEGORY_LABELS = {
  cpu: 'CPU',
  motherboard: 'Motherboard',
  ram: 'RAM',
  ssd: 'SSD',
  ssd_external: 'SSD External',
  harddisk: 'Harddisk',
  gpu: 'Graphics Card',
  psu: 'Power Supply',
  case: 'Case',
  case_fan: 'Case Fan',
  cooler: 'CPU Cooler',
  thermal_paste: 'Thermal Paste',
  monitor: 'Monitor',
  keyboard: 'Keyboard',
  mouse: 'Mouse',
  mousepad: 'Mousepad',
  audio: 'Audio & Headset',
  speaker: 'Speaker',
  microphone: 'Microphone',
  webcam: 'Webcam',
  camera_streaming: 'Camera & Streaming',
  capture_card: 'Capture Card',
  drawing_tablet: 'Drawing Tablet',
  network_card: 'Network Card',
  networking_tools: 'Networking Tools',
  converter_adapter: 'Converter & Adapter',
  cable: 'Kabel',
  flashdisk: 'Flashdisk',
  memory_card: 'Memory Flash',
  usb_hub_card_reader: 'USB Hub & Card Reader',
  enclosure: 'Enclosure',
  ups: 'UPS & Stabilizer',
  printer: 'Printer',
  printer_supply: 'Tinta & Toner',
  scanner: 'Scanner',
  projector: 'Projector',
  paper: 'Kertas & Media Cetak',
  software: 'Software',
  operating_system: 'Operating System',
  sound_card: 'Sound Card',
  laptop_accessory: 'Aksesoris Laptop',
  smartphone_accessory: 'Aksesoris Smartphone',
  gaming_device: 'Gaming Device',
  furniture: 'Meja & Kursi Gaming',
  home_living: 'Modern Home Living',
  cctv_security: 'CCTV & Security',
  bracket_screen: 'Bracket & Screen',
};

/** Label ramah untuk slug kategori ("converter_adapter" -> "Converter & Adapter"). */
export function categoryLabel(slug) {
  if (!slug) return 'Lainnya';
  const key = String(slug).trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (CATEGORY_LABELS[key]) return CATEGORY_LABELS[key];
  return key
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

// Urutan kategori komponen di sidebar katalog (mengikuti alur rakitan).
export const COMPONENT_SLUGS = [
  'cpu',
  'motherboard',
  'ram',
  'gpu',
  'ssd',
  'harddisk',
  'psu',
  'case',
  'cooler',
  'case_fan',
  'monitor',
];

export function effectivePrice(p) {
  if (!p) return 0;
  return p.discount_price > 0 ? p.discount_price : p.price;
}

// "Unggulan" order (discount_desc) is computed client-side:
// the backend only sorts price_asc/price_desc (ProductController.php:59-63).
export function discountPercent(p) {
  if (!p?.price || !(p.discount_price > 0)) return 0;
  return Math.round(((p.price - p.discount_price) / p.price) * 100);
}

export function formatIDR(n) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(n || 0);
}

// Resolve a promotion hero click to an in-app route or external URL.
// Backend P2 will add banner_image/click_target_*; until then every field is optional.
export function promoLink(promo) {
  if (!promo) return '/promo';
  const type = promo.click_target_type;
  const value = promo.click_target_value;
  switch (type) {
    case 'brand':
      return `/katalog?brand=${encodeURIComponent(value)}`;
    case 'category':
      return `/katalog?category=${encodeURIComponent(value)}`;
    case 'product':
      return `/produk/${value}`;
    case 'package':
      return `/paket/${value}`;
    case 'promo':
      return `/promo/${value}`;
    case 'url':
      return value || '/promo';
    default:
      return '/promo';
  }
}

export function isExternal(href) {
  return /^https?:\/\//i.test(href || '');
}
