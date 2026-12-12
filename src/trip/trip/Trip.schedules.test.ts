import { assert, describe, it } from '@effect/vitest'
import { Effect } from 'effect'

import { december, VerifyClaimAttachment } from '@/trip/domain/domain'
import { option1 } from '@/trip/itinerary/option-1'
import {
  currentSchedule,
  storage,
  storageStartingFrom,
  testTrip,
} from '@/trip/trip/testing'
import { add, remove } from '@/trip/trip/Trip.activities.testing'
import { Trip } from '@/trip/trip/Trip'
import { option1With } from '@/trip/trip/Trip.itinerary.testing'

describe('Free days', () => {
  it.effect('stops calling a Day free while it has an Activity', () =>
    Effect.gen(function* () {
      const date = december(14)
      const day = Trip.use((trip) => trip.day(date))
      const dinner = yield* add(1, date, 'Dinner', { time: '19:00' })
      assert.isFalse((yield* day).day.freeDay)
      yield* remove(dinner)
      assert.isTrue((yield* day).day.freeDay)
    }).pipe(Effect.provide([testTrip, storage])),
  )

  it.effect('are not Days with a Day trip', () =>
    Effect.gen(function* () {
      const { days } = yield* currentSchedule

      assert.deepStrictEqual(
        days.filter((day) => day.freeDay).map((day) => day.date),
        [december(16)],
      )
    }).pipe(
      Effect.provide([
        testTrip,
        storageStartingFrom(
          option1With({
            dayTrips: [
              ...option1.dayTrips,
              { date: december(14), place: 'kamakura', optional: true },
            ],
          }),
        ),
      ]),
    ),
  )
})

describe('Verify claims', () => {
  it.effect('can be attached to the Schedule as a whole', () =>
    Effect.gen(function* () {
      const { verifyClaims } = yield* currentSchedule

      assert.deepStrictEqual(
        verifyClaims.map(({ text }) => text),
        ['Rail pass prices change in October.'],
      )
    }).pipe(
      Effect.provide([
        testTrip,
        storageStartingFrom(
          option1With({
            verifyClaims: [
              {
                id: 'rail-pass',
                text: 'Rail pass prices change in October.',
                attachedTo: VerifyClaimAttachment.cases.Itinerary.make({}),
              },
            ],
          }),
        ),
      ]),
    ),
  )
})
