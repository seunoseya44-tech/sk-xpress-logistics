export type Role = 'customer' | 'rider' | 'admin';

export type Profile = {
  id: string;
  full_name: string;
  phone: string | null;
  role: Role;
  push_token: string | null;
  is_active: boolean;
  created_at: string;
};

export type Zone = { id: string; name: string; is_active: boolean; sort_order: number };
export type ZoneRate = { from_zone_id: string; to_zone_id: string; price: number };

export type DeliveryStatus = 'pending' | 'assigned' | 'picked_up' | 'in_transit' | 'delivered' | 'cancelled';
export type PackageSize = 'small' | 'medium' | 'large';
export type PaymentMethod = 'online' | 'cash_on_pickup' | 'cash_on_delivery';

export type Delivery = {
  id: string;
  tracking_code: string;
  customer_id: string;
  rider_id: string | null;
  pickup_address: string;
  pickup_zone_id: string | null;
  pickup_contact_name: string;
  pickup_phone: string;
  dropoff_address: string;
  dropoff_zone_id: string | null;
  recipient_name: string;
  recipient_phone: string;
  package_description: string;
  package_size: PackageSize;
  notes: string | null;
  price: number;
  payment_method: PaymentMethod;
  payment_status: 'unpaid' | 'paid';
  status: DeliveryStatus;
  proof_photo_path: string | null;
  created_at: string;
  updated_at: string;
};

export type DeliveryEvent = { id: number; delivery_id: string; status: string; note: string | null; created_at: string };

export type Bike = {
  id: string;
  name: string;
  description: string;
  price: number;
  image_path: string | null;
  stock: number;
  is_active: boolean;
};

export type BikeOrderStatus = 'pending_payment' | 'paid' | 'processing' | 'delivered' | 'cancelled';
export type BikeOrder = {
  id: string;
  customer_id: string;
  bike_id: string;
  amount: number;
  status: BikeOrderStatus;
  delivery_address: string;
  notes: string | null;
  created_at: string;
  bikes?: Pick<Bike, 'name'> | null;
};

export type PlanType = 'remittance' | 'hire_purchase';
export type BikePlan = {
  id: string;
  holder_id: string;
  bike_id: string | null;
  bike_label: string;
  plan_type: PlanType;
  installment_amount: number;
  frequency: 'weekly' | 'monthly';
  start_date: string;
  total_amount: number | null;
  amount_paid: number;
  status: 'active' | 'completed' | 'suspended';
  notes: string | null;
  created_at: string;
  profiles?: Pick<Profile, 'full_name' | 'phone'> | null;
};

export type DueStatus = 'unpaid' | 'partial' | 'paid' | 'waived';
export type Due = {
  id: string;
  plan_id: string;
  holder_id: string;
  period_start: string;
  due_date: string;
  amount: number;
  amount_paid: number;
  status: DueStatus;
};

export type Payment = {
  id: string;
  reference: string;
  purpose: 'delivery' | 'bike_order' | 'due';
  amount: number;
  status: 'pending' | 'success' | 'failed';
  channel: string | null;
  paid_at: string | null;
  created_at: string;
};

export type TrackingResult = {
  tracking_code: string;
  status: DeliveryStatus;
  pickup_area: string | null;
  dropoff_area: string | null;
  created_at: string;
  rider_name: string | null;
  rider_location: { lat: number; lng: number; updated_at: string } | null;
  events: { status: string; at: string }[];
};
