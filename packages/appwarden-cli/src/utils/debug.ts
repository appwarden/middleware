let debugEnabled = false

export const setDebug = (enabled: boolean) => {
  debugEnabled = enabled
}

export const debug = (...msg: unknown[]) => {
  if (debugEnabled) {
    console.log(...msg)
  }
}
