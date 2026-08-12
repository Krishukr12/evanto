import { describe, expect, it } from 'vitest';
import { resolveNotificationHref } from '@venue-manager/utils';

describe('resolveNotificationHref — concierge deep links', () => {
  const conciergePayload = {
    type: 'NEW_LEAD',
    data: {
      portal: 'concierge',
      conciergeLeadId: 'cl_123',
    },
  };

  it('routes Super Admin to /concierge-leads detail', () => {
    expect(
      resolveNotificationHref('super-admin', conciergePayload, { role: 'SUPER_ADMIN' }),
    ).toBe('/concierge-leads/cl_123');
    expect(
      resolveNotificationHref('super-admin', {
        type: 'NEW_LEAD',
        data: { portal: 'concierge' },
      }, { role: 'SUPER_ADMIN' }),
    ).toBe('/concierge-leads');
  });

  it('routes Lead Executive to /lead-portal detail', () => {
    expect(
      resolveNotificationHref('super-admin', conciergePayload, { role: 'LEAD_EXECUTIVE' }),
    ).toBe('/lead-portal/leads/cl_123');
    expect(
      resolveNotificationHref(
        'super-admin',
        { type: 'TASK_REMINDER', data: { portal: 'concierge', conciergeLeadId: 'cl_9' } },
        { role: 'LEAD_EXECUTIVE' },
      ),
    ).toBe('/lead-portal/leads/cl_9');
  });

  it('routes TASK_REMINDER without lead id by role', () => {
    expect(
      resolveNotificationHref(
        'super-admin',
        { type: 'TASK_REMINDER', data: {} },
        { role: 'LEAD_EXECUTIVE' },
      ),
    ).toBe('/lead-portal');
    expect(
      resolveNotificationHref(
        'super-admin',
        { type: 'TASK_REMINDER', data: {} },
        { role: 'SUPER_ADMIN' },
      ),
    ).toBe('/concierge-leads');
  });

  it('keeps non-concierge NEW_LEAD on allocation for SA', () => {
    expect(
      resolveNotificationHref(
        'super-admin',
        { type: 'NEW_LEAD', data: { enquiryId: 'enq1' } },
        { role: 'SUPER_ADMIN' },
      ),
    ).toBe('/saas/allocation');
  });
});
