import { Schema } from "effect"
import { Rpc, RpcGroup } from "effect/rpc"

const ServerReadyData = Schema.Struct({
  url: Schema.String,
})

export const AppAwaitInitialization = Rpc.make("AppAwaitInitialization", { success: ServerReadyData })

export const AppReconnectService = Rpc.make("AppReconnectService", { success: ServerReadyData })

// The renderer listens for DeepLinksOpened before it reports ready, and acknowledges each delivery once handled.
export const AppReadyDeepLinks = Rpc.make("AppReadyDeepLinks")

export const AppAcknowledgeDeepLinks = Rpc.make("AppAcknowledgeDeepLinks", {
  payload: { attempt: Schema.Number },
})

export const AppIsFirstLaunchOnboardingPending = Rpc.make("AppIsFirstLaunchOnboardingPending", {
  success: Schema.Boolean,
})

export const AppFinishFirstLaunchOnboarding = Rpc.make("AppFinishFirstLaunchOnboarding", {
  payload: { createDefaultProject: Schema.Boolean },
  success: Schema.NullOr(Schema.String),
})

export const AppCheckAppExists = Rpc.make("AppCheckAppExists", {
  payload: { appName: Schema.String },
  success: Schema.Boolean,
})

export const AppResolveAppPath = Rpc.make("AppResolveAppPath", {
  payload: { appName: Schema.String },
  success: Schema.NullOr(Schema.String),
})

export const AppSetBackgroundColor = Rpc.make("AppSetBackgroundColor", {
  payload: { color: Schema.String },
})

export const AppExportDebugLogs = Rpc.make("AppExportDebugLogs", { success: Schema.String })

export const AppSetForceFocus = Rpc.make("AppSetForceFocus", {
  payload: { enabled: Schema.Boolean },
})

export const AppRecordFatalRendererError = Rpc.make("AppRecordFatalRendererError", {
  payload: {
    error: Schema.Struct({
      error: Schema.String,
      url: Schema.String,
      version: Schema.optionalKey(Schema.String),
      platform: Schema.String,
      os: Schema.optionalKey(Schema.String),
    }),
  },
})

export const AppGetSpellcheckEnabled = Rpc.make("AppGetSpellcheckEnabled", { success: Schema.Boolean })

export const AppSetSpellcheckEnabled = Rpc.make("AppSetSpellcheckEnabled", {
  payload: { enabled: Schema.Boolean },
})

export const AppSetNativeTranslations = Rpc.make("AppSetNativeTranslations", {
  payload: { value: Schema.Unknown },
})

export const AppRelaunch = Rpc.make("AppRelaunch")

// A reset reports status and raw tool output only; every user-facing sentence is rendered from an i18n key.
const ResetResult = Schema.Union([
  Schema.Struct({ status: Schema.Literal("missing") }),
  // Windows hands the work to its own console, which closes the app before touching the tunnel.
  Schema.Struct({ status: Schema.Literal("started") }),
  Schema.Struct({
    status: Schema.Literal("done"),
    ip: Schema.optionalKey(Schema.String),
    previous: Schema.optionalKey(Schema.String),
  }),
  Schema.Struct({
    status: Schema.Literal("failed"),
    reason: Schema.Literals(["managed", "command", "verify"]),
    detail: Schema.optionalKey(Schema.String),
  }),
])

export const AppResetUsage = Rpc.make("AppResetUsage", { success: ResetResult })

// The four recovery actions of the NextCode free-limit popup share the reset result shape.
export const AppInfiniteAction = Rpc.make("AppInfiniteAction", {
  payload: { action: Schema.Literals(["tokens", "ip", "cache", "full"]) },
  success: ResetResult,
})

const InfiniteStatus = Schema.Struct({
  ip: Schema.optionalKey(Schema.String),
  warp: Schema.Literals(["connected", "disconnected", "missing", "managed"]),
  proxyPort: Schema.optionalKey(Schema.Number),
})

export const AppGetInfiniteStatus = Rpc.make("AppGetInfiniteStatus", { success: InfiniteStatus })

// WARP on/off from the Infinite settings page. No relaunch: the page re-reads the status after the reply.
export const AppSetWarp = Rpc.make("AppSetWarp", {
  payload: { enabled: Schema.Boolean },
  success: ResetResult,
})

const LauncherStatus = Schema.Union([
  Schema.Struct({ status: Schema.Literal("idle"), version: Schema.optionalKey(Schema.String) }),
  Schema.Struct({ status: Schema.Literal("checking"), version: Schema.optionalKey(Schema.String) }),
  Schema.Struct({ status: Schema.Literal("available"), version: Schema.String, current: Schema.String }),
  Schema.Struct({ status: Schema.Literal("downloading"), version: Schema.String }),
  Schema.Struct({ status: Schema.Literal("ready"), version: Schema.String }),
  Schema.Struct({ status: Schema.Literal("error"), version: Schema.optionalKey(Schema.String), detail: Schema.String }),
])

export const AppGetLauncherUpdate = Rpc.make("AppGetLauncherUpdate", { success: LauncherStatus })

export const AppCheckLauncherUpdate = Rpc.make("AppCheckLauncherUpdate", { success: LauncherStatus })

export const AppInstallLauncherUpdate = Rpc.make("AppInstallLauncherUpdate", { success: LauncherStatus })

// The auto-reset toggle lives in the main process: it keeps watching the server log while the window is closed.
export const AppGetUsageAutoReset = Rpc.make("AppGetUsageAutoReset", { success: Schema.Boolean })

export const AppSetUsageAutoReset = Rpc.make("AppSetUsageAutoReset", {
  payload: { enabled: Schema.Boolean },
})

// Epoch ms of the last automatic reset that needs a failed prompt replayed (0 = none). Read twice
// without clearing means two boots replay once: the admission is idempotent on the original prompt ID.
export const AppGetUsageAutoContinue = Rpc.make("AppGetUsageAutoContinue", { success: Schema.Number })

export const AppClearUsageAutoContinue = Rpc.make("AppClearUsageAutoContinue")

export const AppRpcs = RpcGroup.make(
  AppAwaitInitialization,
  AppReconnectService,
  AppReadyDeepLinks,
  AppAcknowledgeDeepLinks,
  AppIsFirstLaunchOnboardingPending,
  AppFinishFirstLaunchOnboarding,
  AppCheckAppExists,
  AppResolveAppPath,
  AppSetBackgroundColor,
  AppExportDebugLogs,
  AppSetForceFocus,
  AppGetSpellcheckEnabled,
  AppSetSpellcheckEnabled,
  AppRecordFatalRendererError,
  AppSetNativeTranslations,
  AppRelaunch,
  AppResetUsage,
  AppInfiniteAction,
  AppGetInfiniteStatus,
  AppSetWarp,
  AppGetLauncherUpdate,
  AppCheckLauncherUpdate,
  AppInstallLauncherUpdate,
  AppGetUsageAutoReset,
  AppSetUsageAutoReset,
  AppGetUsageAutoContinue,
  AppClearUsageAutoContinue,
)
