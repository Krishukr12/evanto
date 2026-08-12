import { describe, expect, it } from 'vitest';
import { isLiveResourceLimit } from './resource-usage';

describe('resource-usage', () => {
  it('treats venues.max and staff.max as live resource limits', () => {
    expect(isLiveResourceLimit('venues.max')).toBe(true);
    expect(isLiveResourceLimit('staff.max')).toBe(true);
  });

  it('does not treat quotas as live resource limits', () => {
    expect(isLiveResourceLimit('leads.monthly')).toBe(false);
    expect(isLiveResourceLimit('storage.bytes')).toBe(false);
    expect(isLiveResourceLimit('module.crm')).toBe(false);
  });
});
