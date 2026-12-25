export const TICKET_STATUSES = [
  'BOOKED', 'RECEIVED', 'DIAGNOSING', 'WAITING_APPROVAL', 'IN_PROGRESS', 'READY_FOR_PICKUP', 'COMPLETED', 'CANCELLED',
] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];
export const DEVICE_TYPES = ['PC', 'LAPTOP'] as const;
