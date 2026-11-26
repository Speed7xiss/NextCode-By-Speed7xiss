import { Button } from "@opencode/ui/button"
import { Icon } from "@opencode/ui/icon"
import { Loader } from "@opencode/ui/loader"
import { Switch } from "@opencode/ui/switch"
import { createSignal, For, onMount, Show, type Component } from "solid-js"
import { useLanguage } from "@/runtime/i18n/language"
import {
  usePlatform,
  type InfiniteAction,
  type InfiniteStatus,
  type UsageResetResult,
} from "@/runtime/platform/platform"
import { infiniteFailureKey } from "@/shell/infinite/machine"
import { SettingsList } from "@/settings/list"
import { SettingsRow } from "@/settings/row"
import "@/settings/settings.css"

type ActionOption = {
  action: InfiniteAction
  title: string
  description: string
  icon: "code" | "globe" | "archive" | "server"
  dot: string
}

const actions: ActionOption[] = [
  {
    action: "tokens",
    title: "infinite.action.tokens",
    description: "infinite.action.tokens.description",
    icon: "code",
    dot: "bg-emerald-500/80",
  },
  {
    action: "ip",
    title: "infinite.action.ip",
    description: "infinite.action.ip.description",
    icon: "globe",
    dot: "bg-sky-500/80",
  },
  {
    action: "cache",
    title: "infinite.action.cache",
    description: "infinite.action.cache.description",
    icon: "archive",
    dot: "bg-amber-500/80",
  },
  {
    action: "full",
    title: "infinite.action.full",
    description: "infinite.action.full.description",
    icon: "server",
    dot: "bg-fuchsia-500/80",
  },
]

type LastResult = { action: InfiniteAction; result: UsageResetResult }

export const SettingsInfinite: Component<{ active?: boolean }> = () => {
  const language = useLanguage()
  const platform = usePlatform()
  const [status, setStatus] = createSignal<InfiniteStatus>()
  const [refreshing, setRefreshing] = createSignal(false)
  const [busy, setBusy] = createSignal<InfiniteAction>()
  const [warpBusy, setWarpBusy] = createSignal(false)
  const [last, setLast] = createSignal<LastResult>()
  const [autoReset, setAutoReset] = createSignal(false)

  const available = () => platform.platform === "desktop" && !!platform.getInfiniteStatus

  const refresh = async () => {
    if (!available()) return
    setRefreshing(true)
    const value = await platform.getInfiniteStatus?.().catch(() => undefined)
    if (value) setStatus(value)
    setRefreshing(false)
  }

  onMount(() => {
    void refresh()
    void platform.getUsageAutoReset?.().then(setAutoReset).catch(() => undefined)
  })

  const run = async (action: InfiniteAction) => {
    const execute = platform.infiniteAction
    if (!execute || busy()) return

    setBusy(action)
    const result = await execute(action).catch(() => undefined)
    if (result) setLast({ action, result })
    // A successful action relaunches the app from the main process. Keep the button locked until then.
    if (!result || result.status === "failed" || result.status === "missing") setBusy(undefined)
  }

  const restart = () => {
    if (!busy()) void platform.restart()
  }

  const toggleAutoReset = (enabled: boolean) => {
    setAutoReset(enabled)
    void platform.setUsageAutoReset?.(enabled).catch(() => setAutoReset(!enabled))
  }

  const toggleWarp = async (enabled: boolean) => {
    if (warpBusy() || busy() || !platform.setWarp) return
    setWarpBusy(true)
    const result = await platform.setWarp(enabled).catch(() => undefined)
    if (result) setLast({ action: "ip", result })
    await refresh()
    setWarpBusy(false)
  }

  const warpConnected = () => status()?.warp === "connected"
  const warpToggleDisabled = () =>
    warpBusy() || !!busy() || !platform.setWarp || status()?.warp === "missing" || status()?.warp === "managed"

  const warpLabel = () => {
    const value = status()?.warp
    if (!value) return language.t("settings.infinite.status.ip.unknown")
    return language.t(`settings.infinite.status.warp.${value}`)
  }

  const resultText = () => {
    const entry = last()
    if (!entry) return undefined
    if (entry.result.status === "done") return language.t("settings.infinite.result.done")
    if (entry.result.status === "started") return language.t("settings.infinite.result.started")
    if (entry.result.status === "missing") return language.t(infiniteFailureKey("missing"))
    return language.t(infiniteFailureKey(entry.result.reason))
  }

  const resultDetail = () => {
    const value = last()?.result
    return value && "detail" in value ? value.detail : undefined
  }

  return (
    <>
      <div class="settings-tab-header">
        <div class="settings-tab-header-row">
          <div class="flex flex-col gap-1">
            <div class="flex items-center gap-2">
              <h2 class="settings-tab-title">{language.t("settings.tab.infinite")}</h2>
              <span class="rounded-full border border-v2-border-border-base bg-v2-background-bg-layer-02 px-2 py-0.5 text-[10px] leading-4 font-[700] tracking-[0.12em] text-v2-text-text-muted">
                {language.t("settings.infinite.badge.v3")}
              </span>
            </div>
            <span class="text-11-regular text-v2-text-text-muted">
              {language.t("settings.infinite.description")}
            </span>
          </div>
          <Button
            variant="outline"
            icon="reset"
            disabled={!available() || refreshing()}
            onClick={() => void refresh()}
          >
            {refreshing() ? language.t("settings.infinite.refreshing") : language.t("settings.infinite.refresh")}
          </Button>
        </div>
      </div>

      <div class="settings-tab-body">
        <div class="settings-section">
          <div class="flex flex-col gap-1 px-1">
            <h3 class="text-[13px] leading-5 font-[600] text-v2-text-text-muted">
              {language.t("settings.infinite.status.title")}
            </h3>
          </div>
          <div class="grid grid-cols-2 gap-2 xl:grid-cols-4">
            <div class="flex flex-col gap-1 rounded-lg border border-v2-border-border-base bg-v2-background-bg-base px-3 py-2.5">
              <span class="text-[11px] leading-4 text-v2-text-text-faint">
                {language.t("settings.infinite.status.ip")}
              </span>
              <span dir="ltr" class="truncate font-mono text-[13px] leading-5 text-v2-text-text-muted">
                {status()?.ip ?? language.t("settings.infinite.status.ip.unknown")}
              </span>
            </div>
            <div class="flex flex-col gap-1 rounded-lg border border-v2-border-border-base bg-v2-background-bg-base px-3 py-2.5">
              <span class="text-[11px] leading-4 text-v2-text-text-faint">
                {language.t("settings.infinite.status.warp")}
              </span>
              <div class="flex items-center justify-between gap-2">
                <span class="text-[13px] leading-5 text-v2-text-text-muted">{warpLabel()}</span>
                <Show when={status()}>
                  <div data-action="settings-infinite-warp">
                    <Switch
                      checked={warpConnected()}
                      disabled={warpToggleDisabled()}
                      onChange={toggleWarp}
                    />
                  </div>
                </Show>
              </div>
              <span class="text-[11px] leading-4 text-v2-text-text-faint">
                {language.t("settings.infinite.warp.toggle.description")}
              </span>
            </div>
            <div class="flex flex-col gap-1 rounded-lg border border-v2-border-border-base bg-v2-background-bg-base px-3 py-2.5">
              <span class="text-[11px] leading-4 text-v2-text-text-faint">
                {language.t("settings.infinite.status.proxy")}
              </span>
              <span dir="ltr" class="font-mono text-[13px] leading-5 text-v2-text-text-muted">
                {status()?.proxyPort ? `127.0.0.1:${status()?.proxyPort}` : "—"}
              </span>
            </div>
            <div class="flex flex-col gap-1 rounded-lg border border-v2-border-border-base bg-v2-background-bg-base px-3 py-2.5">
              <span class="text-[11px] leading-4 text-v2-text-text-faint">
                {language.t("settings.infinite.status.autoReset")}
              </span>
              <span class="text-[13px] leading-5 text-v2-text-text-muted">
                {autoReset() ? language.t("settings.infinite.on") : language.t("settings.infinite.off")}
              </span>
            </div>
          </div>
        </div>

        <div class="settings-section">
          <div class="flex flex-col gap-1 px-1">
            <h3 class="text-[13px] leading-5 font-[600] text-v2-text-text-muted">
              {language.t("settings.infinite.actions.title")}
            </h3>
            <span class="text-[11px] leading-4 text-v2-text-text-faint">
              {language.t("settings.infinite.actions.description")}
            </span>
          </div>
          <div class="grid grid-cols-1 gap-2 md:grid-cols-2">
            <For each={actions}>
              {(option) => (
                <button
                  type="button"
                  disabled={!platform.infiniteAction || !!busy()}
                  onClick={() => void run(option.action)}
                  class="flex items-start gap-3 rounded-lg border border-v2-border-border-base bg-v2-background-bg-base px-3 py-3 text-left transition-colors hover:bg-v2-background-bg-layer-02 focus-visible:bg-v2-background-bg-layer-02 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50"
                >
                  <span class={`mt-1 size-2 shrink-0 rounded-full ${option.dot}`} />
                  <Icon name={option.icon} size="small" class="mt-0.5 shrink-0 text-v2-text-text-faint" />
                  <span class="flex min-w-0 flex-col gap-0.5">
                    <span class="flex items-center gap-2 text-[13px] leading-5 font-[500] text-v2-text-text-muted">
                      {language.t(option.title)}
                      <Show when={busy() === option.action}>
                        <Loader width={14} height={14} class="text-v2-text-text-muted" />
                      </Show>
                    </span>
                    <span class="text-[12px] leading-4 text-v2-text-text-faint">
                      {language.t(option.description)}
                    </span>
                  </span>
                </button>
              )}
            </For>
          </div>
        </div>

        <Show when={last()}>
          <div class="settings-section">
            <div class="flex flex-col gap-2 rounded-lg border border-v2-border-border-base bg-v2-background-bg-base px-3 py-2.5">
              <span class="text-[11px] leading-4 text-v2-text-text-faint">
                {language.t("settings.infinite.result.title")} · {language.t(`infinite.action.${last()?.action}`)}
              </span>
              <span class="text-[13px] leading-5 text-v2-text-text-muted">{resultText()}</span>
              <Show when={resultDetail()}>
                {(detail) => (
                  <pre
                    dir="ltr"
                    class="m-0 max-h-32 overflow-auto break-all whitespace-pre-wrap rounded-md border border-v2-border-border-base bg-v2-background-bg-layer-02 p-2 font-mono text-[11px] leading-4 text-v2-text-text-faint"
                  >
                    {detail()}
                  </pre>
                )}
              </Show>
            </div>
          </div>
        </Show>

        <div class="settings-section">
          <SettingsList>
            <SettingsRow
              title={language.t("settings.infinite.toggle.autoReset.title")}
              description={language.t("settings.infinite.toggle.autoReset.description")}
            >
              <div data-action="settings-infinite-auto-reset">
                <Switch checked={autoReset()} onChange={toggleAutoReset} />
              </div>
            </SettingsRow>
          </SettingsList>
        </div>

        <div class="settings-section">
          <div class="flex flex-col gap-2 rounded-lg border border-v2-border-border-base bg-v2-background-bg-base px-3 py-3">
            <div class="flex flex-col gap-0.5">
              <span class="text-[13px] leading-5 font-[500] text-v2-text-text-muted">
                {language.t("settings.infinite.restart.title")}
              </span>
              <span class="text-[12px] leading-4 text-v2-text-text-faint">
                {language.t("settings.infinite.restart.description")}
              </span>
            </div>
            <div>
              <Button variant="neutral" icon="reset" disabled={!!busy()} onClick={restart}>
                {language.t("settings.infinite.restart.button")}
              </Button>
            </div>
          </div>
        </div>

        <div class="settings-section">
          <div class="flex flex-col gap-1 px-1">
            <h3 class="text-[13px] leading-5 font-[600] text-v2-text-text-muted">
              {language.t("settings.infinite.tools.title")}
            </h3>
            <span class="text-[11px] leading-4 text-v2-text-text-faint">
              {language.t("settings.infinite.tools.description")}
            </span>
          </div>
          <div class="grid grid-cols-1 gap-2 md:grid-cols-3">
            {[
              {
                title: "settings.infinite.tools.warp",
                description: "settings.infinite.tools.warp.description",
                url: "https://1.1.1.1/",
              },
              {
                title: "settings.infinite.tools.dashboard",
                description: "settings.infinite.tools.dashboard.description",
                url: "https://github.com/ShadowySphinX/Opencode-Unlimited-Limit-Bypass-",
              },
              {
                title: "settings.infinite.tools.proxies",
                description: "settings.infinite.tools.proxies.description",
                url: "https://github.com/Tazmyan/OpenCode-Unlimited",
              },
            ].map((tool) => (
              <button
                type="button"
                onClick={() => platform.openExternal(tool.url)}
                class="flex flex-col items-start gap-1 rounded-lg border border-v2-border-border-base bg-v2-background-bg-base px-3 py-2.5 text-left transition-colors hover:bg-v2-background-bg-layer-02 focus-visible:bg-v2-background-bg-layer-02 focus-visible:outline-none"
              >
                <span class="flex items-center gap-2 text-[13px] leading-5 font-[500] text-v2-text-text-muted">
                  <Icon name="download" size="small" class="text-v2-text-text-faint" />
                  {language.t(tool.title)}
                </span>
                <span class="text-[12px] leading-4 text-v2-text-text-faint">{language.t(tool.description)}</span>
              </button>
            ))}
          </div>
        </div>

        <p class="m-0 px-1 text-[11px] leading-4 text-v2-text-text-faint/80">
          {language.t("settings.infinite.footer")}
        </p>
      </div>
    </>
  )
}
