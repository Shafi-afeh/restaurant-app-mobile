// Regression test for the hydrate/login race: a slow AsyncStorage read must
// never overwrite a session that was created while the read was in flight
// (this was the "admin login sometimes lands on customer tabs" bug).

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuthStore } from '../store/useAuthStore';

const getItem = AsyncStorage.getItem as jest.Mock;

const STALE = {
  id: 'u-customer',
  name: 'Sinta Rahma',
  email: 'customer@foodrescue.id',
  role: 'customer',
  title: 'Community Member',
};

beforeEach(() => {
  useAuthStore.setState({ user: null, hydrated: false, isAuthenticating: false });
  getItem.mockReset();
});

it('hydrate does not clobber a session created while it was reading', async () => {
  let resolveRead!: (value: string | null) => void;
  getItem.mockImplementationOnce(
    () => new Promise((resolve) => { resolveRead = resolve; }),
  );

  const pending = useAuthStore.getState().hydrate();
  // Admin signs in while hydrate's disk read is still in flight.
  const loginResult = await useAuthStore.getState().login('admin@foodrescue.id', 'admin123');
  expect(loginResult.ok).toBe(true);
  resolveRead(JSON.stringify(STALE));
  await pending;

  expect(useAuthStore.getState().user?.role).toBe('admin');
});

it('hydrate restores the persisted session when nothing else ran', async () => {
  getItem.mockResolvedValueOnce(JSON.stringify(STALE));
  await useAuthStore.getState().hydrate();
  expect(useAuthStore.getState().user?.id).toBe('u-customer');
  expect(useAuthStore.getState().hydrated).toBe(true);
});

it('logout clears the session', async () => {
  await useAuthStore.getState().login('admin@foodrescue.id', 'admin123');
  await useAuthStore.getState().logout();
  expect(useAuthStore.getState().user).toBeNull();
});
