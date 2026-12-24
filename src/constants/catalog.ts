export const CATEGORIES = [
  'CPU', 'GPU', 'MOTHERBOARD', 'RAM', 'STORAGE', 'PSU', 'CASE', 'COOLER', 'MONITOR', 'PERIPHERAL', 'ACCESSORY',
] as const;
export type Category = (typeof CATEGORIES)[number];

/** Default requiresSerialNumber bila admin tidak mengisinya. */
export const SERIALIZED_CATEGORIES: readonly Category[] = ['CPU', 'GPU', 'MOTHERBOARD', 'PSU', 'STORAGE'];
export const MAX_IMAGES = 8;
