import { Button } from "@opencode/ui/button"
import { useDialog } from "@opencode/ui/context/dialog"
import { Dialog, DialogBody, DialogFooter, DialogHeader, DialogTitleGroup } from "@opencode/ui/dialog"
import { Loader } from "@opencode/ui/loader"
import { createEffect, createSignal, For, Show, type Accessor } from "solid-js"
import { useLanguage } from "@/runtime/i18n/language"
import { usePlatform, type InfiniteAction } from "@/runtime/platform/platform"
import {
  CLOSED_INFINITE_DIALOG,
  infiniteFailureKey,
  isInfiniteBusy,
  isInfiniteDialogOpen,
  transitionInfiniteDialog,
  type InfiniteDialogEvent,
  type InfiniteDialogState,
} from "./machine"
import { useUsageLimitTicket } from "./notice"

const options = [
  {
    action: "tokens",
    title: "infinite.action.tokens",
    description: "infinite.action.tokens.description",
    dot: "bg-emerald-500/80",
  },
  {
    action: "ip",
    title: "infinite.action.ip",
    description: "infinite.action.ip.description",
    dot: "bg-sky-500/80",
  },
  {
    action: "cache",
    title: "infinite.action.cache",
    description: "infinite.action.cache.description",
    dot: "bg-amber-500/80",
  },
  {
    action: "full",
    title: "infinite.action.full",
    description: "infinite.action.full.description",
    dot: "bg-fuchsia-500/80",
  },
] as const

/**
 * Mounted once in the shell. A free-limit event raises a ticket; the popup opens from that ticket and
 * owns its own lifecycle. Every action is a real main-process recovery path, not a UI stub.
 */
export function InfiniteLimitDialog() {
  const platform = usePlatform()
  const dialog = useDialog()
  const ticket = useUsageLimitTicket()
  const [state, setState] = createSignal<InfiniteDialogState>(CLOSED_INFINITE_DIALOG)

  const dispatch = (event: InfiniteDialogEvent) => setState((current) => transitionInfiniteDialog(current, event))

  const submit = async (action: InfiniteAction) => {
    const run = platform.infiniteAction

    if (!run || isInfiniteBusy(state())) return

    dispatch({ type: "action.chosen", action })
    const result = await run(action).catch(() => undefined)

    if (!result) return dispatch({ type: "action.failed", action, reason: "command" })

    if (result.status === "missing") return dispatch({ type: "action.failed", action, reason: "missing" })

    if (result.status === "failed")
      return dispatch({ type: "action.failed", action, reason: result.reason, detail: result.detail })

    // Both `started` (the console takes over) and `done` (in-place finish) end in a relaunch.
    dispatch({ type: "action.started", action })
  }

  createEffect(() => {
    if (ticket() > 0) dispatch({ type: "open" })
  })

  createEffect(() => {
    if (!isInfiniteDialogOpen(state())) return

    void dialog.show(
      () => (
        <InfiniteLimitPanel
          state={state}
          onSubmit={(action) => void submit(action)}
          onDismiss={() => dispatch({ type: "dialog.dismissed" })}
        />
      ),
      () => dispatch({ type: "dialog.dismissed" }),
      "infinite-limit",
    )
  })

  return <Show when={platform.infiniteAction}>{null}</Show>
}

type PanelProps = {
  state: Accessor<InfiniteDialogState>
  onSubmit: (action: InfiniteAction) => void
  onDismiss: () => void
}

function InfiniteLimitPanel(props: PanelProps) {
  const language = useLanguage()
  const current = () => props.state()
  const busy = () => isInfiniteBusy(current())
  const failure = () => {
    const value = current()
    return value.status === "failed" ? value : undefined
  }
  const failedAction = () => failure()?.action

  const title = () => {
    const value = current()

    if (value.status === "restarting") return language.t("infinite.restarting.title")

    if (value.status === "working") return language.t("infinite.working.title", { action: language.t(optionTitle(value.action)) })

    return language.t("infinite.title")
  }

  const description = () => {
    const value = current()

    if (value.status === "restarting") return language.t("infinite.restarting.description")

    if (value.status === "working") return language.t("infinite.working.description")

    const failed = failure()

    if (failed) return language.t(infiniteFailureKey(failed.reason))

    return language.t("infinite.description")
  }

  const retry = () => {
    const action = failedAction()

    if (action) props.onSubmit(action)
  }

  return (
    <Dialog fit containerClass="w-[min(calc(100vw-32px),520px)]!">
      <DialogHeader hideClose>
        <div class="mb-2 flex items-center gap-2 px-4">
          <span class="rounded-full border border-v2-border-border-base bg-v2-background-bg-layer-02 px-2 py-0.5 text-[11px] leading-4 font-[600] tracking-[0.02em] text-v2-text-text-muted">
            NextCode
          </span>
          <span class="text-[11px] leading-4 font-[500] tracking-[0.14em] text-v2-text-text-faint uppercase">
            {language.t("infinite.badge")}
          </span>
        </div>
        <DialogTitleGroup title={title()} description={description()} />
      </DialogHeader>
      <DialogBody>
        <div class="flex flex-col gap-3 px-4">
          <Show when={!busy() && !failure()}>
            <div class="grid grid-cols-2 gap-2">
              <For each={options}>
                {(option) => (
                  <button
                    type="button"
                    disabled={busy()}
                    onClick={() => props.onSubmit(option.action)}
                    class="flex flex-col items-start gap-1 rounded-lg border border-v2-border-border-base bg-v2-background-bg-base px-3 py-2.5 text-left transition-colors hover:bg-v2-background-bg-layer-02 focus-visible:bg-v2-background-bg-layer-02 focus-visible:outline-none disabled:pointer-events-none"
                  >
                    <span class="flex items-center gap-2 text-[13px] leading-4 font-[500] text-v2-text-text-muted">
                      <span class={`size-2 shrink-0 rounded-full ${option.dot}`} />
                      {language.t(option.title)}
                    </span>
                    <span class="text-[12px] leading-4 text-v2-text-text-faint">{language.t(option.description)}</span>
                  </button>
                )}
              </For>
            </div>
          </Show>

          <Show when={busy()}>
            <div class="flex items-center gap-3 rounded-lg border border-v2-border-border-base bg-v2-background-bg-base px-3 py-3">
              <Loader width={18} height={18} class="shrink-0 text-v2-text-text-muted" />
              <span class="text-[13px] leading-4 text-v2-text-text-muted">{language.t("infinite.working.status")}</span>
            </div>
          </Show>

          <Show when={failure()}>
            {(failed) => (
              <Show when={failed().detail}>
                {(detail) => (
                  <pre
                    dir="ltr"
                    class="m-0 max-h-40 overflow-auto break-all whitespace-pre-wrap rounded-md border border-v2-border-border-base bg-v2-background-bg-base p-2 font-mono text-[12px] leading-4 text-v2-text-text-faint"
                  >
                    {detail()}
                  </pre>
                )}
              </Show>
            )}
          </Show>

          <p class="m-0 text-[11px] leading-4 text-v2-text-text-faint/80">{language.t("infinite.footer")}</p>
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="ghost" autofocus onClick={props.onDismiss}>
          {language.t("common.cancel")}
        </Button>
        <Show when={failure()}>
          <Button variant="neutral" onClick={retry}>
            {language.t("usageReset.retry")}
          </Button>
        </Show>
      </DialogFooter>
    </Dialog>
  )
}

function optionTitle(action: InfiniteAction) {
  return `infinite.action.${action}` as const
}
