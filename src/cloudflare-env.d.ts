// `cf workers types` types a Durable Object binding by its class only when
// the binding names the Worker by its definition. TRIP_STORE names this
// Worker by its own name, which leaves the stub untyped, so this gives it
// the TripStore class.
declare namespace Cloudflare {
  interface Env {
    TRIP_STORE: DurableObjectNamespace<
      import('@/trip/trip-store/TripStore').TripStore
    >
  }
}
