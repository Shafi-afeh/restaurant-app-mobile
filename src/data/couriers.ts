// Mock courier pool — FoodRescue volunteer couriers with masked KTP IDs.

import type { Courier } from '../types';

export const COURIERS: Courier[] = [
  {
    id: 'c1',
    name: 'Budi Santoso',
    phone: '+62 812-3456-7890',
    vehicle: 'Motorcycle · Honda Beat',
    plate: 'B 4123 KJY',
    rating: 4.8,
    deliveries: 214,
    ktpLast4: '4521',
    ktpVerified: true,
  },
  {
    id: 'c2',
    name: 'Dewi Anggraini',
    phone: '+62 813-9876-5432',
    vehicle: 'Motorcycle · Yamaha Mio',
    plate: 'B 6678 TQW',
    rating: 4.9,
    deliveries: 341,
    ktpLast4: '8830',
    ktpVerified: true,
  },
  {
    id: 'c3',
    name: 'Rizky Pratama',
    phone: '+62 856-1122-3344',
    vehicle: 'Bicycle · Polygon',
    plate: '—',
    rating: 4.6,
    deliveries: 97,
    ktpLast4: '2107',
    ktpVerified: true,
  },
  {
    id: 'c4',
    name: 'Maya Kusuma',
    phone: '+62 819-4455-6677',
    vehicle: 'Motorcycle · Suzuki Nex',
    plate: 'B 2210 MRP',
    rating: 4.7,
    deliveries: 156,
    ktpLast4: '6644',
    ktpVerified: false,
  },
];

export function courierById(id: string | undefined): Courier | undefined {
  return COURIERS.find((c) => c.id === id);
}
