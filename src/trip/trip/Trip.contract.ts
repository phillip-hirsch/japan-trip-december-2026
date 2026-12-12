// effect/sql is marked unstable; ADR 0001 adopts it, pinned to effect's version.
// @effect-diagnostics unstableApiUsage:off
import type { Effect, Option } from 'effect'
import type { SqlClient } from 'effect/sql'

import type {
  ActivityAdded,
  ActivityNotFound,
  ActivityTitleInvalid,
  AddActivity,
  ChangeStayBase,
  Coordinates,
  CoordinatesOutsideJapan,
  DayNotFound,
  DayPage,
  DetailTile,
  DetailTilesUnavailable,
  EditActivity,
  HardRuleBroken,
  HomeState,
  HotelDetailTooLong,
  IsoDate,
  LocationLinkRefused,
  MapRailSection,
  MergeStays,
  MoveActivity,
  MoveStayBoundary,
  NoCoordinatesInLink,
  NoteTooLong,
  RemoveActivity,
  ResolveLocationLink,
  ScheduleMap,
  Schedules,
  ScheduleSnapshot,
  SetPin,
  SplitStay,
  StayNotFound,
  StaysEdited,
  TileCoordinates,
  WriteDayNote,
  WriteHotelDetails,
  WriteStayNote,
  WriteTripNote,
} from '@/trip/domain/domain'
import type { DetailTileArchive } from '@/trip/detail-tiles/DetailTileArchive'

/**
 * The Trip service's contract: every method, what it reads and writes, and
 * how it fails. The Trip service implements it, so the whole test seam reads
 * in one place.
 */
export interface TripContract {
  /**
   * Home's state at the current moment of the Clock, in Tokyo: before the
   * Trip, during it (00:00 on December 6 to 23:59:59.999 on December 20,
   * inclusive) or after it.
   */
  readonly home: Effect.Effect<HomeState, never, SqlClient.SqlClient>
  /**
   * One Day of the current Schedule as its page shows it. DayNotFound for a
   * date outside the Trip.
   */
  day(date: IsoDate): Effect.Effect<DayPage, DayNotFound, SqlClient.SqlClient>
  /**
   * The Detail tile at the coordinates, as its archive stores it, still
   * compressed; none outside the archive's boxes, beyond its zoom levels,
   * or at coordinates no map has. DetailTilesUnavailable when the archive
   * can't be read.
   */
  detailTile(
    tile: TileCoordinates,
  ): Effect.Effect<
    Option.Option<DetailTile>,
    DetailTilesUnavailable,
    DetailTileArchive
  >
  /**
   * Every rail section the Itinerary rides, once whichever way it's
   * ridden, and whether the map follows its rail line. Only the rail
   * geometry build and the tests call this.
   */
  readonly railSections: Effect.Effect<ReadonlyArray<MapRailSection>>
  /**
   * The current Schedule and the Trip note, if Phillip has written one, read
   * as one transaction so they never come from two moments.
   */
  readonly schedules: Effect.Effect<Schedules, never, SqlClient.SqlClient>
  /** Reads the Schedule, Trip note, Day pages and map in one transaction. */
  readonly scheduleSnapshot: Effect.Effect<
    ScheduleSnapshot,
    never,
    SqlClient.SqlClient
  >
  readonly scheduleMap: Effect.Effect<ScheduleMap, never, SqlClient.SqlClient>
  /**
   * Writes the Day note on a Day, as a whole value, so the last write
   * wins. An empty note removes it. DayNotFound when the Schedule has no
   * Day on the date; NoteTooLong past 10,000 characters. A refused write
   * writes nothing.
   */
  writeDayNote(
    input: WriteDayNote,
  ): Effect.Effect<void, DayNotFound | NoteTooLong, SqlClient.SqlClient>
  /**
   * Writes the Stay note on a Stay, as a whole value, so the last write
   * wins. An empty note removes it. StayNotFound when the Schedule has no
   * Stay with the id; NoteTooLong past 10,000 characters. A refused write
   * writes nothing.
   */
  writeStayNote(
    input: WriteStayNote,
  ): Effect.Effect<void, StayNotFound | NoteTooLong, SqlClient.SqlClient>
  /**
   * Writes the Hotel details on a Stay, as a whole value, so the last
   * write wins for each field. Each field is trimmed and a blank one
   * removed; all blank leaves the hotel not recorded. The Stay keeps its
   * id. StayNotFound when the Schedule has no Stay with the id;
   * HotelDetailTooLong for a field past 500 characters. A refused write
   * writes nothing.
   */
  writeHotelDetails(
    input: WriteHotelDetails,
  ): Effect.Effect<void, StayNotFound | HotelDetailTooLong, SqlClient.SqlClient>
  /**
   * Splits a Stay between check-in and check-out. The earlier part keeps
   * the Stay's id, Hotel details, Stay note and highlights. A new Stay in
   * the same Base takes the remaining nights with nothing recorded.
   * A new local Move joins the two Stays.
   *
   * Fails with StayNotFound when the Schedule has no Stay with the id, and
   * with HardRuleBroken naming a Stay without nights for a date outside it.
   * Otherwise fails as every Stay edit does. The operation id makes a retry
   * return the first result.
   *
   * Every Stay edit runs as one transaction on the Schedule. Stays and
   * Moves keep their ids. Stays also keep their Hotel details and notes.
   * Verify claims follow their Stays. It returns the Schedule as edited,
   * with its Anchor warnings, which never block the edit. It fails with
   * HardRuleBroken for the first Hard rule it would break. A refused edit
   * writes nothing.
   */
  splitStay(
    input: SplitStay,
  ): Effect.Effect<
    StaysEdited,
    StayNotFound | HardRuleBroken,
    SqlClient.SqlClient
  >
  /**
   * Merges two adjacent Stays in one Base. The earlier Stay keeps its id,
   * Hotel details and Stay note. It takes the later Stay's nights,
   * highlights and Verify claims. The later Stay and the Move between
   * them are removed.
   *
   * Fails with StayNotFound when the Schedule has no Stay with either id,
   * and with HardRuleBroken when the Stays aren't adjacent or are in
   * different Bases. Otherwise it fails like every Stay edit, which
   * splitStay describes.
   * The operation id makes a retry return the first result.
   */
  mergeStays(
    input: MergeStays,
  ): Effect.Effect<
    StaysEdited,
    StayNotFound | HardRuleBroken,
    SqlClient.SqlClient
  >
  /**
   * Moves the date a Stay checks out, as a Stay edit.
   * The next Stay's check-in and the Move between them move to the same
   * date. Both Stays keep their ids, and with them everything else that
   * splitStay says a Stay edit keeps.
   *
   * Fails with StayNotFound when the Schedule has no Stay with the id, and
   * with HardRuleBroken for StayWithoutNights when either
   * Stay would have no nights, and for NotTheTripDates when the last
   * Stay's check-out would move off December 20. A refused move writes
   * nothing.
   */
  moveStayBoundary(
    input: MoveStayBoundary,
  ): Effect.Effect<
    StaysEdited,
    StayNotFound | HardRuleBroken,
    SqlClient.SqlClient
  >
  /**
   * Changes the Base of a Stay to a place in the catalogue, as a Stay edit, which splitStay describes. The Stay keeps
   * its id, Hotel details and Stay note, but loses its highlights,
   * which described the old Base. The Moves on either side keep their mode
   * and lose their rail sections and duration, so their travel time is
   * unknown. Changing a Base to the place it already is changes nothing.
   *
   * Fails with StayNotFound when the Schedule has no Stay with the id, and
   * with HardRuleBroken (PlaceNotInCatalogue) for a place outside the
   * catalogue. It also fails as every Stay edit does.
   */
  changeStayBase(
    input: ChangeStayBase,
  ): Effect.Effect<
    StaysEdited,
    StayNotFound | HardRuleBroken,
    SqlClient.SqlClient
  >
  /**
   * Writes the Trip note as a whole value, so the last write wins. An empty
   * note removes it. NoteTooLong past 10,000 characters, writing nothing.
   */
  writeTripNote(
    input: WriteTripNote,
  ): Effect.Effect<void, NoteTooLong, SqlClient.SqlClient>
  /**
   * Adds an Activity on a Day, its title trimmed, as
   * one transaction that also records the operation id with its result.
   * Repeating the operation id returns that result and writes nothing. A
   * timed Activity goes before the first with a later time; any other
   * goes last. DayNotFound when the Schedule has no Day on the date; ActivityTitleInvalid for a
   * blank title or one past 200 characters; NoteTooLong past 10,000
   * characters.
   */
  addActivity(
    input: AddActivity,
  ): Effect.Effect<
    ActivityAdded,
    DayNotFound | ActivityTitleInvalid | NoteTooLong,
    SqlClient.SqlClient
  >
  /**
   * Writes the fields an edit carries on an Activity, so the last write
   * wins for each field; its time stays on its Day's date and its place in
   * the order stays. ActivityNotFound when the Schedule has no Activity
   * with the id; ActivityTitleInvalid and NoteTooLong as when adding. A
   * refused write writes nothing.
   */
  editActivity(
    input: EditActivity,
  ): Effect.Effect<
    void,
    ActivityNotFound | ActivityTitleInvalid | NoteTooLong,
    SqlClient.SqlClient
  >
  removeActivity(
    input: RemoveActivity,
  ): Effect.Effect<void, ActivityNotFound, SqlClient.SqlClient>
  /**
   * Moves an Activity to just before another on the same Day, or after the
   * rest. ActivityNotFound when the Schedule has no Activity with either
   * id on that Day, so an Activity never moves to another Day.
   */
  moveActivity(
    input: MoveActivity,
  ): Effect.Effect<void, ActivityNotFound, SqlClient.SqlClient>
  /**
   * The coordinates a Google Maps link Phillip pasted carries, for him to
   * confirm as a Pin. It saves nothing. It reads only https links on
   * google.com/maps, maps.google.com, maps.app.goo.gl and goo.gl/maps, and
   * follows a short link for at most five redirects, each on those hosts,
   * within ten seconds. The coordinates come from, in order of preference,
   * the place's pin, the centre of the map shown, or a q=lat,lng query.
   * LocationLinkRefused when the link or a redirect breaks those rules, or
   * it can't follow the link; NoCoordinatesInLink when the link carries
   * none; CoordinatesOutsideJapan for a place elsewhere.
   */
  resolveLocationLink(
    input: ResolveLocationLink,
  ): Effect.Effect<
    Coordinates,
    LocationLinkRefused | NoCoordinatesInLink | CoordinatesOutsideJapan
  >
  /**
   * Sets the Pin on an Activity or a Stay's hotel, as a whole value, so the last write wins; no Pin removes it. The hotel's
   * Pin is part of the Stay's hotel, as its Hotel details are, and neither
   * write touches the other. ActivityNotFound or StayNotFound when the
   * Schedule has no such Activity
   * or Stay; LocationLinkRefused for a link that isn't a Google Maps link;
   * CoordinatesOutsideJapan for a Pin elsewhere.
   * A refused write writes nothing.
   */
  setPin(
    input: SetPin,
  ): Effect.Effect<
    void,
    | ActivityNotFound
    | StayNotFound
    | LocationLinkRefused
    | CoordinatesOutsideJapan,
    SqlClient.SqlClient
  >
}
