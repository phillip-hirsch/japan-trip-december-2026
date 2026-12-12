import { lazy } from 'react'
import type { ComponentType } from 'react'

import { LazyMap } from '@/components/lazy-map'
import type { ScheduleMap as ScheduleMapData } from '@/trip/domain/domain'

// MapLibre and its styles form their own chunk, which the server build never
// includes: the map renders only in the browser.
const ScheduleMapCanvas: ComponentType<{ map: ScheduleMapData }> = import.meta
  .env.SSR
  ? () => null
  : lazy(() => import('@/components/schedule-map-canvas'))

export function ScheduleMap({ map }: { map: ScheduleMapData }) {
  return (
    <LazyMap className="absolute inset-0 aspect-auto rounded-none border-0 sm:aspect-auto">
      <ScheduleMapCanvas map={map} />
    </LazyMap>
  )
}
