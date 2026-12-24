export const ROLES = ['CUSTOMER', 'STAFF_GUDANG', 'TEKNISI', 'ADMIN'] as const;
export type Role = (typeof ROLES)[number];
