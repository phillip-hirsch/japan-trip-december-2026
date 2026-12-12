import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'

import { LastUpdated } from '@/components/last-updated'
import { TripNote } from '@/components/notes'
import { AnchorWarnings } from '@/components/schedule-rules'
import { ScheduleSections } from '@/components/schedule-sections'
import { VerifyClaims } from '@/components/verify-claims'
import { loadQuery, schedulesQuery } from '@/trip/client/queries'
import { pageTitle } from '@/lib/app-identity'

export const Route = createFileRoute('/schedule/')({
  loader: {
    handler: ({ context }) => loadQuery(context.queryClient, schedulesQuery),
    staleReloadMode: 'blocking',
  },
  head: () => ({ meta: [{ title: pageTitle('Schedule') }] }),
  component: SchedulePage,
})

function SchedulePage() {
  const { current: schedule, tripNote } = useSuspenseQuery(schedulesQuery).data

  return (
    <article className="mx-auto w-full max-w-3xl px-5 py-7 md:px-12 md:py-12">
      <header>
        <h1 className="text-4xl font-semibold md:text-5xl">Schedule</h1>
        <LastUpdated query={schedulesQuery} className="mt-3" />
        <AnchorWarnings warnings={schedule.anchorWarnings} className="mt-6" />
        <VerifyClaims claims={schedule.verifyClaims} className="mt-6" />
      </header>
      <ScheduleSections schedule={schedule} />
      <section aria-labelledby="trip-note" className="mt-12">
        <h2 id="trip-note" className="mb-4 text-xl font-semibold">
          Trip note
        </h2>
        <TripNote note={tripNote} labelledBy="trip-note" />
      </section>
    </article>
  )
}
