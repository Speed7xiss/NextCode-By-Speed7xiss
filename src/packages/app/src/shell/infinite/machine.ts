import type { InfiniteAction } from "@/runtime/platform/platform"

export type InfiniteFailure = "missing" | "managed" | "command" | "verify"

/**
 * The NextCode limit popup. One discriminated union owns every phase the user can see: the closed
 * popup, the action list, the in-flight action, the relaunch and a failure with its raw tool detail.
 */
export type InfiniteDialogState =
  | { status: "closed" }
  | { status: "open" }
  | { status: "working"; action: InfiniteAction }
  | { status: "restarting"; action: InfiniteAction }
  | { status: "failed"; action: InfiniteAction; reason: InfiniteFailure; detail?: string }

export type InfiniteDialogEvent =
  | { type: "open" }
  | { type: "action.chosen"; action: InfiniteAction }
  | { type: "action.started"; action: InfiniteAction }
  | { type: "action.done"; action: InfiniteAction }
  | { type: "action.failed"; action: InfiniteAction; reason: InfiniteFailure; detail?: string }
  | { type: "dialog.dismissed" }

export const CLOSED_INFINITE_DIALOG: InfiniteDialogState = { status: "closed" }

export function transitionInfiniteDialog(
  state: InfiniteDialogState,
  event: InfiniteDialogEvent,
): InfiniteDialogState {
  switch (event.type) {
    case "open":
      return state.status === "closed" || state.status === "failed" ? { status: "open" } : state

    case "action.chosen":
      return state.status === "open" || state.status === "failed" ? { status: "working", action: event.action } : state

    case "action.started":
    case "action.done":
      return state.status === "working" && state.action === event.action
        ? { status: "restarting", action: event.action }
        : state

    case "action.failed":
      if (state.status !== "working" || state.action !== event.action) return state
      return event.detail
        ? { status: "failed", action: event.action, reason: event.reason, detail: event.detail }
        : { status: "failed", action: event.action, reason: event.reason }

    case "dialog.dismissed":
      return state.status === "open" || state.status === "failed" ? CLOSED_INFINITE_DIALOG : state
  }
}

export function isInfiniteBusy(state: InfiniteDialogState) {
  return state.status === "working" || state.status === "restarting"
}

export function isInfiniteDialogOpen(state: InfiniteDialogState) {
  return state.status === "open" || state.status === "failed"
}

export function infiniteActionKey(action: InfiniteAction) {
  return `infinite.action.${action}` as const
}

export function infiniteFailureKey(reason: InfiniteFailure) {
  return `infinite.failed.${reason}` as const
}
