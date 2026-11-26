import { createSignal } from "solid-js"

// A module singleton is enough: the limit event and the popup live in the same renderer bundle, and
// the counter makes two rapid limit errors two separate tickets instead of one collapsed boolean.
const [limitTicket, setLimitTicket] = createSignal(0)

export function noticeUsageLimit() {
  setLimitTicket((ticket) => ticket + 1)
}

export function useUsageLimitTicket() {
  return limitTicket
}
