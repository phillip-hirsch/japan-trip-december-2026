import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query'
import { act, createElement } from 'react'
import type { ReactNode } from 'react'

import {
  connected,
  offline,
  reportConnection,
} from '@/access/connection-status'
import { queryDefaults } from '@/trip/client/query-client'

// Tells React that this test renders through `act`, so it doesn't warn.
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

/**
 * A query client for a hook test, with the app's query defaults. It never
 * retries a failed read.
 */
export const testQueryClient = () =>
  new QueryClient({
    defaultOptions: { queries: { ...queryDefaults, retry: false } },
  })

/** Lets pending reads answer and the renders they cause finish. */
export const settle = () =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)))

/** Whether a loader's read answers or fails. */
export const outcomeOf = (read: Promise<unknown>) =>
  read.then(
    () => 'answered',
    () => 'failed',
  )

/** A read that never reaches the server, as the transport reports it. */
export const serverOutOfReach = async (): Promise<never> => {
  reportConnection(offline)
  throw new TypeError('Failed to fetch')
}

/**
 * A read that never reaches the server, though another request gets an answer
 * before this read's failure settles. The transport reports the app offline,
 * then connected again.
 */
export const outOfReachAsAnotherRequestAnswers = async (): Promise<never> => {
  reportConnection(offline)
  queueMicrotask(() => reportConnection(connected))
  throw new TypeError('Failed to fetch')
}

/** `children` rendered with `queryClient`, as the app's root provides it. */
export const withClient = (
  queryClient: QueryClient,
  ...children: Array<ReactNode>
) => createElement(QueryClientProvider, { client: queryClient }, ...children)

/**
 * The network drops. The browser and the transport both report it offline,
 * inside `act`, since a page that is showing re-renders.
 */
export const loseConnection = () =>
  act(async () => {
    onlineManager.setOnline(false)
    reportConnection(offline)
  })
