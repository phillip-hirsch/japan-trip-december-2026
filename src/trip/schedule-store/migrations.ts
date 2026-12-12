// effect/sql is marked unstable; ADR 0001 adopts it, pinned to effect's version.
// @effect-diagnostics unstableApiUsage:off
// The schema of Phillip's editable data, applied in order by Effect's SQLite
// migrator: in the Durable Object's constructor, and over Node's SQLite in the
// tests. Never edit a migration that has shipped; add the next one.
import { Effect } from 'effect'
import { Migrator, SqlClient } from 'effect/sql'

export const migrations = Migrator.fromRecord({
  '0001_schedules': Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    // A Durable Object runs one statement per call.
    yield* sql`
      CREATE TABLE schedules (
        id TEXT PRIMARY KEY,
        status TEXT NOT NULL CHECK (status IN ('current', 'archived')),
        sourceOptionNumber INTEGER NOT NULL,
        sourceContentVersion TEXT NOT NULL,
        chosenAt TEXT NOT NULL,
        birthdayOutline TEXT NOT NULL
      )
    `
    yield* sql`
      CREATE UNIQUE INDEX schedulesOneCurrent ON schedules (status)
      WHERE status = 'current'
    `
    yield* sql`
      CREATE TABLE stays (
        id TEXT PRIMARY KEY,
        scheduleId TEXT NOT NULL REFERENCES schedules (id),
        base TEXT NOT NULL,
        checkIn TEXT NOT NULL,
        checkOut TEXT NOT NULL,
        accommodation TEXT NOT NULL,
        highlights TEXT NOT NULL
      )
    `
    yield* sql`CREATE INDEX staysBySchedule ON stays (scheduleId, checkIn)`
    yield* sql`
      CREATE TABLE days (
        scheduleId TEXT NOT NULL REFERENCES schedules (id),
        date TEXT NOT NULL,
        description TEXT,
        PRIMARY KEY (scheduleId, date)
      )
    `
    yield* sql`
      CREATE TABLE moves (
        id TEXT PRIMARY KEY,
        scheduleId TEXT NOT NULL REFERENCES schedules (id),
        date TEXT NOT NULL,
        mode TEXT NOT NULL,
        sections TEXT NOT NULL,
        duration TEXT
      )
    `
    yield* sql`CREATE INDEX movesBySchedule ON moves (scheduleId, date)`
    yield* sql`
      CREATE TABLE dayTrips (
        id TEXT PRIMARY KEY,
        scheduleId TEXT NOT NULL REFERENCES schedules (id),
        position INTEGER NOT NULL,
        date TEXT NOT NULL,
        place TEXT NOT NULL,
        optional INTEGER NOT NULL
      )
    `
    yield* sql`CREATE INDEX dayTripsBySchedule ON dayTrips (scheduleId, position)`
    yield* sql`
      CREATE TABLE verifyClaims (
        id TEXT PRIMARY KEY,
        scheduleId TEXT NOT NULL REFERENCES schedules (id),
        position INTEGER NOT NULL,
        text TEXT NOT NULL,
        attachedTo TEXT NOT NULL
      )
    `
    yield* sql`
      CREATE INDEX verifyClaimsBySchedule ON verifyClaims (scheduleId, position)
    `
    yield* sql`
      CREATE TABLE anchors (
        id TEXT PRIMARY KEY,
        scheduleId TEXT NOT NULL REFERENCES schedules (id),
        position INTEGER NOT NULL,
        anchor TEXT NOT NULL
      )
    `
    yield* sql`CREATE INDEX anchorsBySchedule ON anchors (scheduleId, position)`
    yield* sql`
      CREATE TABLE operations (
        id TEXT PRIMARY KEY,
        result TEXT NOT NULL
      )
    `
  }),
  '0002_schedules_archived_at': Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    yield* sql`ALTER TABLE schedules ADD COLUMN archivedAt TEXT`
  }),
  '0003_days_note': Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    yield* sql`ALTER TABLE days ADD COLUMN note TEXT`
  }),
  '0004_stays_note': Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    yield* sql`ALTER TABLE stays ADD COLUMN note TEXT`
  }),
  '0005_trip_note': Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    yield* sql`
      CREATE TABLE tripNote (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        note TEXT NOT NULL
      )
    `
  }),
  '0006_checklist': Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    yield* sql`
      CREATE TABLE checklistTicks (
        scheduleId TEXT NOT NULL REFERENCES schedules (id),
        itemId TEXT NOT NULL,
        PRIMARY KEY (scheduleId, itemId)
      )
    `
    yield* sql`
      CREATE TABLE ownChecklistItems (
        id TEXT PRIMARY KEY,
        position INTEGER NOT NULL UNIQUE,
        text TEXT NOT NULL,
        reminderDate TEXT,
        ticked INTEGER NOT NULL
      )
    `
  }),
  '0007_activities': Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    yield* sql`
      CREATE TABLE activities (
        id TEXT PRIMARY KEY,
        scheduleId TEXT NOT NULL,
        date TEXT NOT NULL,
        position INTEGER NOT NULL,
        title TEXT NOT NULL,
        time TEXT,
        note TEXT,
        FOREIGN KEY (scheduleId, date) REFERENCES days (scheduleId, date)
      )
    `
    yield* sql`
      CREATE INDEX activitiesByDay ON activities (scheduleId, date, position)
    `
  }),
  '0008_stays_hotel': Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    yield* sql`ALTER TABLE stays ADD COLUMN hotelName TEXT`
    yield* sql`ALTER TABLE stays ADD COLUMN hotelAddress TEXT`
    yield* sql`ALTER TABLE stays ADD COLUMN hotelConfirmationNumber TEXT`
  }),
  '0009_pins': Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient

    for (const table of ['activities', 'stays']) {
      yield* sql`ALTER TABLE ${sql(table)} ADD COLUMN pinLatitude REAL`
      yield* sql`ALTER TABLE ${sql(table)} ADD COLUMN pinLongitude REAL`
      yield* sql`ALTER TABLE ${sql(table)} ADD COLUMN pinLink TEXT`
    }
  }),
  // The Schedule is the one store start creates; choosing, archiving and
  // restoring are gone (ADR 0007).
  '0010_one_schedule': Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient

    // The Birthday outline becomes the December 15 Day note, unless Phillip
    // has written one.
    yield* sql`
      UPDATE days SET note = (
        SELECT birthdayOutline FROM schedules WHERE schedules.id = days.scheduleId
      )
      WHERE date = '2026-12-15' AND (note IS NULL OR note = '')
        AND scheduleId IN (SELECT id FROM schedules WHERE status = 'current')
    `

    for (const table of [
      'activities',
      'checklistTicks',
      'anchors',
      'verifyClaims',
      'dayTrips',
      'moves',
      'days',
      'stays',
    ]) {
      yield* sql`
        DELETE FROM ${sql(table)}
        WHERE scheduleId IN (SELECT id FROM schedules WHERE status = 'archived')
      `
    }

    yield* sql`DELETE FROM schedules WHERE status = 'archived'`

    // Only a choose or a restore recorded a result naming a Schedule id.
    yield* sql`
      DELETE FROM operations
      WHERE json_extract(result, '$.scheduleId') IS NOT NULL
    `

    yield* sql`DROP INDEX schedulesOneCurrent`

    for (const column of [
      'status',
      'sourceOptionNumber',
      'sourceContentVersion',
      'chosenAt',
      'archivedAt',
      'birthdayOutline',
    ]) {
      yield* sql`ALTER TABLE schedules DROP COLUMN ${sql(column)}`
    }

    // Every row has the same key, 0, so the store refuses a second Schedule.
    // The Trip reads the Schedule with no order or limit and would miss one.
    yield* sql`CREATE UNIQUE INDEX schedulesOne ON schedules ((0))`
  }),
  '0011_remove_checklist': Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    yield* sql`DROP TABLE checklistTicks`
    yield* sql`DROP TABLE ownChecklistItems`

    // Only adding a Checklist item recorded a result with an itemId.
    yield* sql`
      DELETE FROM operations WHERE json_extract(result, '$.itemId') IS NOT NULL
    `
  }),
})
