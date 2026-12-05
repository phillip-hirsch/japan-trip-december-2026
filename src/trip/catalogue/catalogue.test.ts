import { assert, describe, it } from '@effect/vitest'

import { places } from '@/trip/catalogue/places'
import { stations } from '@/trip/catalogue/rail'
import { isInJapan } from '@/trip/location-links/pins'

// A guard on the catalogue's data, like kept-data-version.test.ts: it has no
// behaviour of its own to drive.
const catalogue = { places, stations }

const toFourPlaces = (degrees: number) => Number(degrees.toFixed(4))

describe('The catalogue', () => {
  it('gives every place and station coordinates in Japan, in decimal degrees to four places', () => {
    const wrong = Object.entries(catalogue).flatMap(([kind, entries]) =>
      Object.entries(entries).flatMap(([id, { coordinates }]) => {
        const { latitude, longitude } = coordinates

        return isInJapan(coordinates) &&
          toFourPlaces(latitude) === latitude &&
          toFourPlaces(longitude) === longitude
          ? []
          : [`${kind}.${id}: ${latitude}, ${longitude}`]
      }),
    )

    assert.deepStrictEqual(wrong, [])
  })
})
