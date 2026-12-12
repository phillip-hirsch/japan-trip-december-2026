import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'

import { LastUpdated } from '@/components/last-updated'
import { ScheduleMap } from '@/components/schedule-map'
import { loadQuery, scheduleMapQuery } from '@/trip/client/queries'
import { pageTitle } from '@/lib/app-identity'

export const Route = createFileRoute('/map')({
  loader: {
    handler: ({ context }) => loadQuery(context.queryClient, scheduleMapQuery),
    staleReloadMode: 'blocking',
  },
  head: () => ({ meta: [{ title: pageTitle('Map') }] }),
  component: MapPage,
})

function MapPage() {
  const map = useSuspenseQuery(scheduleMapQuery).data

  return (
    <div className="relative flex-1">
      <h1 className="sr-only">Map</h1>
      <ScheduleMap map={map} />
      {/* Leave room for the attribution when it wraps on narrow maps. */}
      <LastUpdated
        query={scheduleMapQuery}
        className="absolute bottom-16 left-2.5 z-10 rounded-md border bg-background px-2 py-1 shadow-sm lg:bottom-2.5"
      />
    </div>
  )
}
