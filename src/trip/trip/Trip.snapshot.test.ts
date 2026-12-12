import { assert, describe, it } from '@effect/vitest'
import { Effect, Predicate } from 'effect'

import { tripDates } from '@/trip/domain/calendar'
import { december } from '@/trip/domain/domain'
import type { ScheduleSnapshot } from '@/trip/domain/domain'
import { option1 } from '@/trip/itinerary/option-1'
import { add } from '@/trip/trip/Trip.activities.testing'
import { kyotoStayId, storage, testTrip } from '@/trip/trip/testing'
import { Trip } from '@/trip/trip/Trip'

const scheduleSnapshot = Trip.use((trip) => trip.scheduleSnapshot)

const writeTripNote = Trip.use((trip) =>
  trip.writeTripNote({ note: 'Pack light.' }),
)

/** Every note and address the snapshot carries, by where it was written. */
const notesAndAddressesOf = ({ schedules, days }: ScheduleSnapshot) => ({
  tripNote: schedules.tripNote,
  stayNotes: schedules.current.stays.flatMap(({ note }) => note ?? []),
  addresses: schedules.current.stays.flatMap(({ hotel }) =>
    Predicate.isTagged('Recorded')(hotel) ? (hotel.address ?? []) : [],
  ),
  dayNotes: days.flatMap(({ day }) => day.note ?? []),
  activities: days.flatMap(({ day }) =>
    day.activities.map(({ title }) => `${day.date} ${title}`),
  ),
  tonightsAddresses: days.flatMap(({ day, tonight }) =>
    tonight && Predicate.isTagged('Recorded')(tonight.hotel)
      ? [`${day.date} ${tonight.hotel.address}`]
      : [],
  ),
})

describe('Trip.scheduleSnapshot', () => {
  it.effect(
    'reads the whole current Schedule: every Day page and every note and address',
    () =>
      Effect.gen(function* () {
        const kyoto = yield* kyotoStayId

        yield* Trip.use((trip) =>
          trip.writeDayNote({
            date: december(14),
            note: 'Onsen at 18:00.',
          }),
        )
        yield* Trip.use((trip) =>
          trip.writeStayNote({ stayId: kyoto, note: 'Near Gion.' }),
        )
        yield* Trip.use((trip) =>
          trip.writeHotelDetails({
            stayId: kyoto,
            details: { name: 'Ryokan Example', address: '1 Example-cho' },
          }),
        )
        yield* add(3, december(15), 'Kiyomizu-dera')
        yield* writeTripNote

        const snapshot = yield* scheduleSnapshot

        assert.deepStrictEqual(
          {
            days: snapshot.days.map(({ day }) => day.date),
            ...notesAndAddressesOf(snapshot),
          },
          {
            days: [...tripDates],
            tripNote: 'Pack light.',
            stayNotes: ['Near Gion.'],
            addresses: ['1 Example-cho'],
            dayNotes: ['Onsen at 18:00.', option1.birthdayOutline],
            activities: ['2026-12-15 Kiyomizu-dera'],
            // The Kyoto Stay covers the nights of December 9 to 12.
            tonightsAddresses: [9, 10, 11, 12].map(
              (day) => `${december(day)} 1 Example-cho`,
            ),
          },
        )
      }).pipe(Effect.provide([testTrip, storage])),
  )

  it.effect(
    'matches the Schedules, every Day page and the Schedule map as each is read on its own',
    () =>
      Effect.gen(function* () {
        yield* add(2, december(9), 'Senso-ji')

        const snapshot = yield* scheduleSnapshot

        assert.deepStrictEqual(snapshot, {
          readAt: (yield* Trip.use((trip) => trip.home)).readAt,
          schedules: yield* Trip.use((trip) => trip.schedules),
          days: yield* Effect.forEach(tripDates, (date) =>
            Trip.use((trip) => trip.day(date)),
          ),
          map: yield* Trip.use((trip) => trip.scheduleMap),
        })
      }).pipe(Effect.provide([testTrip, storage])),
  )
})
