// Template spesifikasi per kategori (FR-013).
// Baris template terkunci (tanpa tombol hapus); Socket & TDP ditandai wajib.
// Baris custom ditambahkan bebas oleh admin.

export const SOCKETS = [
  'AM4',
  'AM5',
  'LGA1151',
  'LGA1200',
  'LGA1700',
  'LGA1851',
  'sTRX4',
];

export const MEMORY_TYPES = ['DDR4', 'DDR5', 'DDR3'];

export const FORM_FACTORS = ['MINI-ITX', 'MICRO-ATX', 'ATX', 'E-ATX'];

export const CHIPSETS = [
  'A620',
  'B650',
  'X670',
  'B760',
  'Z790',
  'H610',
  'H770',
  'B860',
  'Z890',
];

export const SSD_INTERFACES = ['SATA', 'NVMe', 'M.2 NVMe'];

export const PSU_EFFICIENCY = ['80+ White', '80+ Bronze', '80+ Gold', '80+ Platinum'];

/** Field numerik disimpan sebagai angka, bukan string. */
export const NUMERIC_KEYS = new Set([
  'tdp',
  'wattage_w',
  'length',
  'max_gpu_length',
  'capacity',
  'speed',
  'cores',
  'threads',
  'clock_ghz',
  'boost_clock_ghz',
  'vram',
]);

export const TEMPLATES = {
  cpu: [
    { key: 'socket', label: 'Socket', type: 'select', options: SOCKETS, required: true },
    { key: 'tdp', label: 'TDP', type: 'number', unit: 'W', required: true },
    { key: 'cores', label: 'Cores', type: 'number' },
    { key: 'threads', label: 'Threads', type: 'number' },
    { key: 'boost_clock_ghz', label: 'Boost Clock', type: 'number', unit: 'GHz' },
  ],
  motherboard: [
    { key: 'socket', label: 'Socket', type: 'select', options: SOCKETS, required: true },
    { key: 'chipset', label: 'Chipset', type: 'select', options: CHIPSETS },
    { key: 'form_factor', label: 'Form Factor', type: 'select', options: FORM_FACTORS },
    { key: 'type', label: 'Tipe Memori', type: 'select', options: MEMORY_TYPES },
  ],
  ram: [
    { key: 'type', label: 'Tipe Memori', type: 'select', options: MEMORY_TYPES, required: true },
    { key: 'capacity', label: 'Kapasitas', type: 'number', unit: 'GB' },
    { key: 'speed', label: 'Kecepatan', type: 'number', unit: 'MHz' },
  ],
  ssd: [
    { key: 'capacity', label: 'Kapasitas', type: 'number', unit: 'GB' },
    { key: 'interface', label: 'Interface', type: 'select', options: SSD_INTERFACES },
  ],
  gpu: [
    { key: 'tdp', label: 'TDP', type: 'number', unit: 'W', required: true },
    { key: 'length', label: 'Panjang VGA', type: 'number', unit: 'mm' },
    { key: 'vram', label: 'VRAM', type: 'number', unit: 'GB' },
  ],
  case: [
    { key: 'form_factor', label: 'Form Factor', type: 'select', options: FORM_FACTORS },
    { key: 'max_gpu_length', label: 'Max Panjang VGA', type: 'number', unit: 'mm' },
  ],
  psu: [
    { key: 'wattage_w', label: 'Daya', type: 'number', unit: 'W', required: true },
    { key: 'efficiency', label: 'Efisiensi', type: 'select', options: PSU_EFFICIENCY },
  ],
};

export function templateFor(category) {
  return TEMPLATES[category] || [];
}

/** Ambil nilai tampilan untuk sebuah field (angka tetap ditampilkan apa adanya). */
export function specValue(specs, field) {
  const value = specs?.[field.key];
  return value === null || value === undefined ? '' : String(value);
}

/** Normalisasi specs sebelum dikirim: field numerik jadi Number, kosong dibuang. */
export function normalizeSpecs(specs, template) {
  const out = {};
  const numeric = new Set(template.filter((f) => f.type === 'number').map((f) => f.key));

  for (const [key, rawValue] of Object.entries(specs || {})) {
    const value = typeof rawValue === 'string' ? rawValue.trim() : rawValue;
    if (value === '' || value === null || value === undefined) continue;

    if (numeric.has(key) || NUMERIC_KEYS.has(key)) {
      const number = Number(String(value).replace(/[^0-9.]/g, ''));
      if (!Number.isNaN(number)) out[key] = number;
    } else {
      out[key] = value;
    }
  }

  return out;
}
