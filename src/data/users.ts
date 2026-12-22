// Demo accounts — front-end only auth until a real backend is wired up.

export type UserRole = 'admin' | 'customer';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  title: string;
}

export interface DemoAccount extends AuthUser {
  password: string;
  hint: string;
}

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    id: 'u-admin',
    name: 'Arya Wijaya',
    email: 'admin@foodrescue.id',
    password: 'admin123',
    role: 'admin',
    title: 'Operations Lead',
    hint: 'Full dashboard access',
  },
  {
    id: 'u-customer',
    name: 'Sinta Rahma',
    email: 'customer@foodrescue.id',
    password: 'rescue123',
    role: 'customer',
    title: 'Community Member',
    hint: 'Browse & reserve surplus',
  },
];

export function findAccount(email: string): DemoAccount | undefined {
  const normalized = email.trim().toLowerCase();
  return DEMO_ACCOUNTS.find((account) => account.email === normalized);
}
