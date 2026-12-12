import { Link, useNavigate } from '@tanstack/react-router'
import { Predicate } from 'effect'
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'

import { Activities } from '@/components/activities'
import { ButtonLink } from '@/components/button-link'
import { DayPlan, isBirthday, MoveDetails } from '@/components/day-details'
import { HotelDetailsList } from '@/components/hotel-details'
import { LastUpdated } from '@/components/last-updated'
import { DayNote } from '@/components/notes'
import { PlaceName } from '@/components/place-name'
import { stayElementId } from '@/components/stay-section'
import { useSwipe } from '@/hooks/use-swipe'
import { cn } from '@/lib/utils'
import { places } from '@/trip/catalogue/places'
import type { ScreenQuery } from '@/trip/client/last-updated'
import {
  formatDay,
  formatShortDate,
  formatWeekday,
  nextTripDate,
  previousTripDate,
  tripDates,
} from '@/trip/domain/calendar'
import type { DayPage, IsoDate } from '@/trip/domain/domain'

function DayStep({
  date,
  direction,
}: {
  date: IsoDate | undefined
  direction: 'Previous' | 'Next'
}) {
  if (!date) return <span />
  const Icon = direction === 'Previous' ? ChevronLeftIcon : ChevronRightIcon

  return (
    <ButtonLink
      to="/schedule/$date"
      params={{ date }}
      variant="outline"
      size="icon-lg"
      aria-label={`${direction} day, ${formatDay(date)}`}
    >
      <Icon aria-hidden />
    </ButtonLink>
  )
}

export function ScheduleDayView({
  page: { day, tonight, nextMove },
  eyebrow,
  query,
}: {
  page: DayPage
  eyebrow: string
  query: ScreenQuery
}) {
  const navigate = useNavigate()
  const previous = previousTripDate(day.date)
  const next = nextTripDate(day.date)

  const stepTo = (date: IsoDate | undefined) => {
    if (date) void navigate({ to: '/schedule/$date', params: { date } })
  }

  const swipe = useSwipe({
    onSwipeLeft: () => stepTo(next),
    onSwipeRight: () => stepTo(previous),
  })

  return (
    <article
      className="mx-auto w-full max-w-3xl space-y-7 px-5 py-7 md:px-12 md:py-12"
      {...swipe}
    >
      <header>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <p className="tracking-widest uppercase">
            {eyebrow} · Day {tripDates.indexOf(day.date) + 1} of{' '}
            {tripDates.length}
          </p>
          <LastUpdated query={query} />
        </div>
        <nav
          aria-label="Days"
          className="mt-4 grid grid-cols-[2.5rem_1fr_2.5rem] items-center text-center"
        >
          <DayStep direction="Previous" date={previous} />
          <h1
            className={cn(
              'text-2xl font-semibold sm:text-3xl',
              isBirthday(day.anchors) && 'text-primary',
            )}
          >
            <time dateTime={day.date}>
              <span className="sm:hidden">
                {formatWeekday(day.date)}, {formatShortDate(day.date)}
              </span>
              <span className="hidden sm:inline">{formatDay(day.date)}</span>
            </time>
          </h1>
          <DayStep direction="Next" date={next} />
        </nav>
        <div className="mt-6 flex flex-col gap-2 empty:hidden">
          <DayPlan day={day} />
        </div>
      </header>
      {tonight && (
        <section aria-labelledby="tonight" className="space-y-2 border-y py-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="tonight" className="text-lg font-semibold">
              Tonight · <PlaceName place={tonight.base} />
            </h2>
            <Link
              to="/schedule"
              hash={stayElementId(tonight.id)}
              className="text-sm underline underline-offset-4"
            >
              {Predicate.isTagged('Recorded')(tonight.hotel)
                ? 'View stay'
                : 'Add hotel'}
            </Link>
          </div>
          {Predicate.isTagged('Recorded')(tonight.hotel) && (
            <HotelDetailsList details={tonight.hotel} />
          )}
          <p className="text-sm text-muted-foreground">
            Check out{' '}
            <time dateTime={tonight.checkOut}>
              {formatDay(tonight.checkOut)}
            </time>
          </p>
        </section>
      )}
      <div className="flex flex-wrap gap-3 has-[form]:flex-col">
        <section
          aria-labelledby="activities"
          className={day.activities.length ? 'w-full' : undefined}
        >
          <h2
            id="activities"
            className={
              day.activities.length ? 'mb-3 text-xl font-semibold' : 'sr-only'
            }
          >
            Activities
          </h2>
          <Activities
            date={day.date}
            activities={day.activities}
            near={tonight?.base.coordinates ?? places.tokyo.coordinates}
            labelledBy="activities"
          />
        </section>
        <section
          aria-labelledby="note"
          className={day.note ? 'w-full' : undefined}
        >
          <h2
            id="note"
            className={day.note ? 'mb-3 text-xl font-semibold' : 'sr-only'}
          >
            Day note
          </h2>
          <DayNote date={day.date} note={day.note} labelledBy="note" />
        </section>
      </div>
      {nextMove && nextMove.date > day.date && (
        <section
          aria-labelledby="next-move"
          className="space-y-2 border-t pt-5"
        >
          <h2 id="next-move" className="text-sm text-muted-foreground">
            Next move ·{' '}
            <Link
              to="/schedule/$date"
              params={{ date: nextMove.date }}
              className="underline underline-offset-4"
            >
              {formatDay(nextMove.date)}
            </Link>
          </h2>
          <MoveDetails move={nextMove} />
        </section>
      )}
      <Link
        to="/schedule"
        hash={day.date}
        className="block text-sm underline underline-offset-4"
      >
        View day in schedule
      </Link>
    </article>
  )
}
