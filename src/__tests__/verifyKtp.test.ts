// Unit tests for verifyKtpNumber — the 16-digit Indonesian NIK check
// used at courier handover.

import { verifyKtpNumber } from '../services/courierService';

// NIK layout: PPRRSS DDMMYY SSSS — province 35 (East Java), day 14, month 05
const VALID = '3507231405820001';
// Female birth dates add +40 to the day: 54 → real day 14
const VALID_FEMALE = '3507235405820001';

describe('verifyKtpNumber', () => {
  it('accepts a valid 16-digit NIK and returns the last 4', () => {
    const r = verifyKtpNumber(VALID);
    expect(r).toEqual({ ok: true, last4: '0001' });
  });

  it('accepts female birth-date encoding (day + 40)', () => {
    const r = verifyKtpNumber(VALID_FEMALE);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.last4).toBe('0001');
  });

  it('strips non-digit characters before validating', () => {
    const r = verifyKtpNumber('3507-2314-0582-0001');
    expect(r.ok).toBe(true);
  });

  it('rejects wrong length', () => {
    const r = verifyKtpNumber('35072314058');
    expect(r).toEqual({ ok: false, error: 'KTP must be exactly 16 digits.' });
  });

  it('rejects repeated identical digits', () => {
    const r = verifyKtpNumber('1111111111111111');
    expect(r.ok).toBe(false);
  });

  it('rejects an out-of-range province code', () => {
    const r = verifyKtpNumber('9907231405820001');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain('Province');
  });

  it('rejects an impossible birth date', () => {
    const r = verifyKtpNumber('3507233213820001'); // month = 13
    expect(r.ok).toBe(false);
  });
});
