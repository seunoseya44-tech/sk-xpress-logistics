import type { BikeOrderStatus, DeliveryStatus, DueStatus } from './types';

export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'brand';

export const deliveryStatus: Record<DeliveryStatus, { label: string; tone: Tone }> = {
  pending: { label: 'Awaiting rider', tone: 'warning' },
  assigned: { label: 'Rider assigned', tone: 'info' },
  picked_up: { label: 'Picked up', tone: 'brand' },
  in_transit: { label: 'On the way', tone: 'brand' },
  delivered: { label: 'Delivered', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};

export const DELIVERY_FLOW: DeliveryStatus[] = ['pending', 'assigned', 'picked_up', 'in_transit', 'delivered'];

/** What a rider can do next with a job. */
export const riderNextStep: Partial<Record<DeliveryStatus, { to: DeliveryStatus; action: string }>> = {
  assigned: { to: 'picked_up', action: 'Confirm pickup' },
  picked_up: { to: 'in_transit', action: 'Start delivery' },
  in_transit: { to: 'delivered', action: 'Mark delivered' },
};

export const bikeOrderStatus: Record<BikeOrderStatus, { label: string; tone: Tone }> = {
  pending_payment: { label: 'Awaiting payment', tone: 'warning' },
  paid: { label: 'Paid', tone: 'success' },
  processing: { label: 'Processing', tone: 'info' },
  delivered: { label: 'Delivered', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};

export const dueStatus: Record<DueStatus, { label: string; tone: Tone }> = {
  unpaid: { label: 'Unpaid', tone: 'warning' },
  partial: { label: 'Part paid', tone: 'info' },
  paid: { label: 'Paid', tone: 'success' },
  waived: { label: 'Waived', tone: 'neutral' },
};

export const planTypeLabel = { remittance: 'Weekly remittance', hire_purchase: 'Hire purchase' } as const;

export const packageSizeLabel = { small: 'Small', medium: 'Medium', large: 'Large' } as const;

export const paymentMethodLabel = {
  online: 'Pay now (card / transfer)',
  cash_on_pickup: 'Pay at pickup',
  cash_on_delivery: 'Pay on delivery',
} as const;
