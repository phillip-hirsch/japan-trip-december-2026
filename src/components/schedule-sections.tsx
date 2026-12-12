import { useHydrated, useLocation } from '@tanstack/react-router'
import { Predicate } from 'effect'

import { DayTimeline } from '@/components/day-timeline'
import { HotelDetailsField } from '@/components/hotel-details'
import { PinField } from '@/components/pin-field'
import { StayNote } from '@/components/notes'
import { StayBoundaryField } from '@/components/stay-boundary'
import { StayBaseField } from '@/components/stay-base'
import { NewPlaceBadge } from '@/components/new-place-badge'
import { PlaceName } from '@/components/place-name'
import { VerifyClaims } from '@/components/verify-claims'
import { formatNights, formatShortDate } from '@/trip/domain/calendar'
import { StaySection, stayElementId } from '@/components/stay-section'
import { SplitMergeStay } from '@/components/split-merge-stay'
import type { ScheduleDetail, ScheduleStayDetail } from '@/trip/domain/domain'

function StayDetails({
  schedule,
  stay,
  expanded,
}: {
  schedule: ScheduleDetail
  stay: ScheduleStayDetail
  expanded: boolean
}) {
  const hotel = Predicate.isTagged('Recorded')(stay.hotel)
    ? stay.hotel
    : undefined

  return (
    <details open={expanded} className="group/stay">
      <summary className="cursor-pointer py-3 text-sm select-none hover:underline">
        <span className="[overflow-wrap:anywhere]">
          {hotel?.name
            ? `${hotel.name} · Stay details`
            : 'Hotel and stay details'}
          {stay.verifyClaims.length > 0 &&
            ` · ${stay.verifyClaims.length} to verify`}
        </span>
        <span className="ml-2 hidden text-primary group-has-[[role=alert]]/stay:inline">
          Not saved
        </span>
      </summary>
      <div className="mb-4 flex flex-col gap-5 rounded-lg border p-4">
        <StaySection heading="Hotel" stay={stay}>
          {(headingId) => (
            <>
              <HotelDetailsField
                stayId={stay.id}
                hotel={stay.hotel}
                labelledBy={headingId}
              />
              <PinField
                target={{ stayId: stay.id }}
                pin={hotel?.pin}
                near={stay.base.coordinates}
                noun="pin"
                labelledBy={headingId}
              />
            </>
          )}
        </StaySection>
        <StaySection heading="Note" stay={stay}>
          {(headingId) => (
            <StayNote
              stayId={stay.id}
              note={stay.note}
              labelledBy={headingId}
            />
          )}
        </StaySection>
        {stay.highlights.length > 0 && (
          <p className="text-sm">{stay.highlights.join(', ')}</p>
        )}
        <VerifyClaims claims={stay.verifyClaims} />
        <StayBaseField stay={stay} anchorWarnings={schedule.anchorWarnings} />
        <StayBoundaryField
          stay={stay}
          stays={schedule.stays}
          anchorWarnings={schedule.anchorWarnings}
        />
        <SplitMergeStay
          stay={stay}
          stays={schedule.stays}
          anchorWarnings={schedule.anchorWarnings}
        />
      </div>
    </details>
  )
}

export function ScheduleSections({ schedule }: { schedule: ScheduleDetail }) {
  const hydrated = useHydrated()
  const hash = useLocation({ select: (location) => location.hash })

  return (
    <div className="mt-8 space-y-10">
      {schedule.stays.map((stay, index) => {
        const id = stayElementId(stay.id)
        const next = schedule.stays[index + 1]

        // Departure belongs to the last Stay even though it has no night.
        const days = schedule.days.filter(
          (day) =>
            day.date >= stay.checkIn && (!next || day.date < next.checkIn),
        )

        return (
          <section
            key={stay.id}
            id={id}
            aria-labelledby={id + '-title'}
            className="scroll-mt-6"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b pb-2">
              <h2
                id={id + '-title'}
                className="flex items-center gap-2 text-xl font-semibold"
              >
                <PlaceName place={stay.base} />
                <NewPlaceBadge place={stay.base} />
              </h2>
              <p className="text-xs text-muted-foreground">
                {formatShortDate(stay.checkIn)} –{' '}
                {formatShortDate(stay.checkOut)} · {formatNights(stay.nights)}
              </p>
            </div>
            <StayDetails
              stay={stay}
              schedule={schedule}
              expanded={hydrated && hash === id}
            />
            <DayTimeline days={days} />
          </section>
        )
      })}
    </div>
  )
}
