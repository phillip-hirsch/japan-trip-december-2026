import { Schema } from 'effect'

import { Checklist } from '@/trip/domain/domain.checklist'
import { DayPage, ScheduleMap, Schedules } from '@/trip/domain/domain.schedule'

/** All offline pages and the server time for Home, read in one transaction. */
export const ScheduleSnapshot = Schema.Struct({
  // Older servers return every page without a timestamp.
  readAt: Schema.optionalKey(Schema.String),
  schedules: Schedules,
  days: Schema.Array(DayPage),
  checklist: Checklist,
  map: ScheduleMap,
})

export type ScheduleSnapshot = typeof ScheduleSnapshot.Type
