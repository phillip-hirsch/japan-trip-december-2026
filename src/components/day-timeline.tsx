import { Link } from '@tanstack/react-router'
import { ChevronRightIcon } from 'lucide-react'

import { DayPlan, isBirthday } from '@/components/day-details'
import { Item, ItemActions, ItemContent, ItemMedia } from '@/components/ui/item'
import { cn } from '@/lib/utils'
import {
  formatDay,
  formatDayOfMonth,
  timeOfDayOf,
  formatWeekday,
} from '@/trip/domain/calendar'
import type { ScheduleDayDetail } from '@/trip/domain/domain'

function DayItem({ day }: { day: ScheduleDayDetail }) {
  const birthday = isBirthday(day.anchors)

  return (
    <Item
      size="sm"
      className={cn(
        'items-start',
        birthday && 'border-primary/40 bg-primary/10',
      )}
      render={<Link to="/schedule/$date" params={{ date: day.date }} />}
    >
      <ItemMedia className="w-10 flex-col items-center gap-0 self-start">
        <time dateTime={day.date} className="flex flex-col items-center">
          <span className="sr-only">{formatDay(day.date)}</span>
          <span
            aria-hidden
            className="text-[0.6875rem] tracking-widest text-muted-foreground uppercase"
          >
            {formatWeekday(day.date)}
          </span>
          <span
            aria-hidden
            className={cn(
              'font-heading text-2xl leading-none tabular-nums',
              birthday && 'text-primary',
            )}
          >
            {formatDayOfMonth(day.date)}
          </span>
        </time>
      </ItemMedia>
      <ItemContent className="min-w-0 gap-1.5">
        <DayPlan day={day} />
        {day.activities.map(({ id, title, time }) => (
          <p key={id} className="font-medium [overflow-wrap:anywhere]">
            {time && (
              <span className="mr-2 text-muted-foreground tabular-nums">
                {timeOfDayOf(time)}
              </span>
            )}
            {title}
          </p>
        ))}
      </ItemContent>
      <ItemActions className="self-center">
        <ChevronRightIcon
          aria-hidden
          className="size-4 text-muted-foreground"
        />
      </ItemActions>
    </Item>
  )
}

export function DayTimeline({
  days,
}: {
  days: ReadonlyArray<ScheduleDayDetail>
}) {
  return (
    <ol className="divide-y">
      {days.map((day) => (
        <li key={day.date} id={day.date} className="scroll-mt-4">
          <DayItem day={day} />
        </li>
      ))}
    </ol>
  )
}
