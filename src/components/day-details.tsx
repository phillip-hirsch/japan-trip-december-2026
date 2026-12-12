import { Predicate } from 'effect'
import {
  ArrowRightIcon,
  BuildingIcon,
  LuggageIcon,
  MapPinnedIcon,
  TrainFrontIcon,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

import { NewPlaceBadge } from '@/components/new-place-badge'
import { OptionalBadge } from '@/components/optional-badge'
import { PlaceName } from '@/components/place-name'
import { Badge } from '@/components/ui/badge'
import { VerifyClaims } from '@/components/verify-claims'
import { cn } from '@/lib/utils'
import { formatDurationRange } from '@/trip/domain/calendar'
import type {
  Anchor,
  DayTripDetail,
  MoveDetail,
  MoveMode,
  ScheduleDayDetail,
} from '@/trip/domain/domain'

const anchorBadges: Record<
  Anchor['_tag'],
  { label: string; variant: 'default' | 'secondary' | 'outline' }
> = {
  Arrival: { label: 'Arrival', variant: 'secondary' },
  ShigeharuVisit: { label: 'Shigeharu', variant: 'outline' },
  Birthday: { label: 'Birthday', variant: 'default' },
  Departure: { label: 'Departure', variant: 'secondary' },
}

export const isBirthday = (anchors: ReadonlyArray<Anchor>) =>
  anchors.some((anchor) => Predicate.isTagged('Birthday')(anchor))

function AnchorBadges({
  anchors,
  freeDay,
}: {
  anchors: ReadonlyArray<Anchor>
  freeDay: boolean
}) {
  if (anchors.length === 0 && !freeDay) return null

  return (
    <div className="flex flex-wrap gap-1.5">
      {anchors.map((anchor) => {
        const badge = anchorBadges[anchor._tag]

        return (
          <Badge
            key={anchor._tag}
            variant={badge.variant}
            className={cn(
              Predicate.isTagged('ShigeharuVisit')(anchor) && 'border-dashed',
            )}
          >
            {badge.label}
          </Badge>
        )
      })}
      {freeDay && (
        <Badge
          variant="outline"
          className="border-dashed text-muted-foreground"
        >
          Free day
        </Badge>
      )}
    </div>
  )
}

function AnchorNotes({ anchors }: { anchors: ReadonlyArray<Anchor> }) {
  return anchors.map((anchor) =>
    Predicate.isTagged('ShigeharuVisit')(anchor) ? (
      <p key={anchor._tag} className="text-xs text-muted-foreground">
        Tentative, in the {anchor.slot}
        {anchor.thursdayBackup && ', with Thursday morning as a backup'}.
      </p>
    ) : null,
  )
}

const moveModes: Record<MoveMode, { label: string; icon: LucideIcon }> = {
  train: { label: 'Train', icon: TrainFrontIcon },
  local: { label: 'Local', icon: BuildingIcon },
}

function MoveRoute({ move }: { move: MoveDetail }) {
  return (
    <p className="flex flex-wrap items-center gap-1.5">
      <LuggageIcon className="size-4 text-muted-foreground" aria-hidden />
      <span className="sr-only">Move</span>
      <PlaceName place={move.from} />
      <span className="inline-flex items-center gap-1.5">
        <ArrowRightIcon
          className="size-3.5 text-muted-foreground"
          aria-hidden
        />
        <span className="sr-only">to</span>
        <PlaceName place={move.to} />
      </span>
    </p>
  )
}

const isLocalWithinOneBase = (move: MoveDetail) =>
  move.mode === 'local' && move.from.id === move.to.id

/**
 * The Move's mode, travel time and changes. A train Move without a
 * duration has its travel time unknown, as after a Base change.
 */
function MoveTravel({ move }: { move: MoveDetail }) {
  const { label, icon: Icon } = moveModes[move.mode]

  return (
    <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
      <Icon className="size-3.5" aria-hidden />
      <span className="text-foreground">{label}</span>
      {!isLocalWithinOneBase(move) && (
        <span>
          ·{' '}
          {move.duration
            ? formatDurationRange(move.duration)
            : 'travel time unknown'}
        </span>
      )}
      {move.changes.map((station) => (
        <span key={station.id}>· change at {station.name}</span>
      ))}
    </p>
  )
}

export function MoveDetails({ move }: { move: MoveDetail }) {
  return (
    <div className="space-y-1">
      <MoveRoute move={move} />
      <MoveTravel move={move} />
    </div>
  )
}

function DayTripLine({
  dayTrip: { place, optional },
}: {
  dayTrip: DayTripDetail
}) {
  return (
    <p className="flex flex-wrap items-center gap-1.5">
      <MapPinnedIcon className="size-4 text-muted-foreground" aria-hidden />
      <span className="text-muted-foreground">Day trip</span>
      <PlaceName place={place} />
      <NewPlaceBadge place={place} />
      {optional && <OptionalBadge />}
    </p>
  )
}

export function DayPlan({ day }: { day: ScheduleDayDetail }) {
  return (
    <>
      <AnchorBadges anchors={day.anchors} freeDay={day.freeDay} />
      <AnchorNotes anchors={day.anchors} />
      {day.move && <MoveDetails move={day.move} />}
      {day.dayTrips.map((trip) => (
        <DayTripLine key={trip.id} dayTrip={trip} />
      ))}
      {day.description && <p>{day.description}</p>}
      <VerifyClaims claims={day.verifyClaims} />
    </>
  )
}
