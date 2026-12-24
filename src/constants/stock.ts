export const MOVEMENT_TYPES = [
  'IN_PURCHASE', 'OUT_SALE', 'RESERVED', 'RELEASED', 'ADJUSTMENT', 'RMA_RETURN', 'SALE_CANCELLED',
] as const;
export type MovementType = (typeof MOVEMENT_TYPES)[number];

export const REFERENCE_TYPES = ['ORDER', 'PO', 'OPNAME', 'MANUAL', 'SERVICE'] as const;
export type ReferenceType = (typeof REFERENCE_TYPES)[number];
