import { Schema, model, type InferSchemaType, type HydratedDocument } from 'mongoose';

const tariffItemSchema = new Schema(
  {
    label: { type: String, required: true, trim: true },
    price: { type: String, required: true, trim: true },
    badge: { type: String, trim: true },
  },
  { _id: false },
);

const arenaZoneSchema = new Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      enum: ['vip', 'ac', 'regular', 'ps'],
    },
    tabLabel: { type: String, required: true, trim: true },
    eyebrow: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    cardTitle: { type: String, required: true, trim: true },
    badge: { type: String, required: true, trim: true },
    startPriceLabel: { type: String, required: true, trim: true },
    ctaLabel: { type: String, required: true, trim: true },
    subtitle: { type: String, required: true, trim: true },
    theme: {
      type: String,
      enum: ['red', 'amber', 'cyan', 'violet'],
      default: 'cyan',
    },
    sortOrder: { type: Number, default: 0 },
    tariffs: { type: [tariffItemSchema], default: [] },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export type ArenaZoneDoc = HydratedDocument<InferSchemaType<typeof arenaZoneSchema>>;
export const ArenaZone = model('ArenaZone', arenaZoneSchema);

const DEFAULT_ZONES = [
  {
    key: 'vip',
    tabLabel: 'PC VIP',
    eyebrow: 'ARENA KOMPETITIF 165HZ',
    title: 'Daftar Tarif PC VIP',
    cardTitle: 'PC VIP ARENA',
    badge: 'VIP 165HZ',
    startPriceLabel: 'Rp 10K / jam',
    ctaLabel: 'Pilih VIP',
    subtitle: 'Monitor 165Hz, kursi gaming ergonomis, headset surround, dan koneksi stabil bebas lag.',
    theme: 'red',
    sortOrder: 1,
    tariffs: [
      { label: 'Reguler / Jam', price: 'Rp 10.000' },
      { label: 'Paket 3 Jam', price: 'Rp 27.000', badge: 'FAVORIT' },
      { label: 'Paket 5 Jam', price: 'Rp 42.000' },
      { label: 'Paket Malam (22.00–06.00)', price: 'Rp 35.000' },
    ],
  },
  {
    key: 'ac',
    tabLabel: 'PC AC',
    eyebrow: 'RUANGAN SEJUK & NYAMAN',
    title: 'Daftar Tarif PC AC Comfort',
    cardTitle: 'PC AC COMFORT',
    badge: 'AC + COMFORT',
    startPriceLabel: 'Rp 6K / jam',
    ctaLabel: 'Pilih AC',
    subtitle: 'Ruangan full AC adem dan nyaman buat mabar santai berjam-jam tanpa gerah.',
    theme: 'amber',
    sortOrder: 2,
    tariffs: [
      { label: 'Reguler / Jam', price: 'Rp 6.000' },
      { label: 'Paket 3 Jam', price: 'Rp 16.000', badge: 'FAVORIT' },
      { label: 'Paket 5 Jam', price: 'Rp 25.000' },
      { label: 'Paket Malam (22.00–06.00)', price: 'Rp 22.000' },
    ],
  },
  {
    key: 'regular',
    tabLabel: 'PC REGULAR',
    eyebrow: 'MABAR HEMAT & NYAMAN',
    title: 'Daftar Tarif PC Regular',
    cardTitle: 'PC REGULAR',
    badge: 'HEMAT',
    startPriceLabel: 'Rp 5K / jam',
    ctaLabel: 'Pilih Reg',
    subtitle: 'Pilihan pas buat mabar Valorant, Dota 2, PB, GTA V, hingga tugas harian cepat.',
    theme: 'cyan',
    sortOrder: 3,
    tariffs: [
      { label: 'Reguler / Jam', price: 'Rp 5.000' },
      { label: 'Paket 3 Jam', price: 'Rp 14.000', badge: 'HEMAT' },
      { label: 'Paket 5 Jam', price: 'Rp 22.000' },
      { label: 'Paket Malam (22.00–06.00)', price: 'Rp 18.000' },
    ],
  },
  {
    key: 'ps',
    tabLabel: 'PS3 & PS4',
    eyebrow: 'LOUNGE MABAR SANTAI',
    title: 'Daftar Tarif PS3 & PS4',
    cardTitle: 'PS3 & PS4',
    badge: 'CONSOLE',
    startPriceLabel: 'Rp 7K / jam',
    ctaLabel: 'Lounge',
    subtitle: 'Sofa empuk & TV layar besar buat tanding bola FC/PES, racing, dan fighting bareng teman di Telukbetung.',
    theme: 'violet',
    sortOrder: 4,
    tariffs: [
      { label: 'PS3 / Jam', price: 'Rp 7.000' },
      { label: 'PS4 / Jam', price: 'Rp 12.000', badge: 'FAVORIT' },
      { label: 'Paket 3 Jam PS4', price: 'Rp 32.000' },
      { label: 'Paket 5 Jam PS4', price: 'Rp 50.000' },
    ],
  },
];

/** Otomatis mengisi 4 zona default jika collection arenazones masih kosong */
export async function ensureDefaultArenaZones() {
  const existing = await ArenaZone.countDocuments();
  if (existing === 0) {
    await ArenaZone.insertMany(DEFAULT_ZONES);
  }
}