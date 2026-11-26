import { describe, expect, test } from "bun:test"
import {
  CLOSED_INFINITE_DIALOG,
  transitionInfiniteDialog,
  type InfiniteDialogEvent,
  type InfiniteDialogState,
} from "./machine"

const replay = (events: InfiniteDialogEvent[], state: InfiniteDialogState = CLOSED_INFINITE_DIALOG) =>
  events.reduce((value, event) => transitionInfiniteDialog(value, event), state)

describe("infinite limit dialog", () => {
  test("a limit ticket opens the popup and a chosen action claims the work", () => {
    const open = replay([{ type: "open" }])
    expect(open).toEqual({ status: "open" })

    const working = replay([{ type: "action.chosen", action: "tokens" }], open)
    expect(working).toEqual({ status: "working", action: "tokens" })

    // A second choice cannot start a different action while the first runs.
    expect(transitionInfiniteDialog(working, { type: "action.chosen", action: "full" })).toBe(working)
  })

  test("both in-place and console results land on the same restart state", () => {
    const working = replay([{ type: "open" }, { type: "action.chosen", action: "ip" }])
    expect(replay([{ type: "action.started", action: "ip" }], working)).toEqual({ status: "restarting", action: "ip" })
    expect(replay([{ type: "action.done", action: "ip" }], working)).toEqual({ status: "restarting", action: "ip" })
  })

  test("a stale result for another action cannot change the current one", () => {
    const working = replay([{ type: "open" }, { type: "action.chosen", action: "cache" }])
    expect(transitionInfiniteDialog(working, { type: "action.failed", action: "tokens", reason: "command" })).toBe(working)
    expect(transitionInfiniteDialog(working, { type: "action.failed", action: "cache", reason: "verify" })).toEqual({
      status: "failed",
      action: "cache",
      reason: "verify",
    })
  })

  test("dismissing a failure closes the popup and a late result cannot reopen it", () => {
    const failed = replay([
      { type: "open" },
      { type: "action.chosen", action: "full" },
      { type: "action.failed", action: "full", reason: "managed" },
    ])
    expect(failed).toEqual({ status: "failed", action: "full", reason: "managed" })

    const closed = transitionInfiniteDialog(failed, { type: "dialog.dismissed" })
    expect(closed).toBe(CLOSED_INFINITE_DIALOG)
    expect(transitionInfiniteDialog(closed, { type: "action.failed", action: "full", reason: "managed" })).toBe(closed)
  })
})
