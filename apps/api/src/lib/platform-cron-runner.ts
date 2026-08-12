import { AppError } from './errors';
import { PLATFORM_CRON_IDS } from './cron-run-tracker';
import { runLifecycleSafely } from '../jobs/saas-cron';
import { runConciergeFollowUpTracked } from '../jobs/concierge-cron';
import { runAttendanceMidnightTracked } from '../jobs/attendance-cron';
import { runLeadSlaTracked } from '../modules/notifications';

export async function runPlatformCronNow(id: string) {
  switch (id) {
    case PLATFORM_CRON_IDS.SAAS_LIFECYCLE:
      return runLifecycleSafely('manual');
    case PLATFORM_CRON_IDS.CONCIERGE_FOLLOWUP:
      return runConciergeFollowUpTracked('manual');
    case PLATFORM_CRON_IDS.ATTENDANCE_MIDNIGHT:
      return runAttendanceMidnightTracked('manual');
    case PLATFORM_CRON_IDS.LEAD_SLA_ESCALATION:
      return runLeadSlaTracked('manual');
    default:
      throw AppError.notFound(`Unknown cron: ${id}`);
  }
}
