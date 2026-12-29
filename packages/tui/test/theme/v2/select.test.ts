import { expect, test } from "bun:test"
import { selectTheme, selectThemeMode, supportsThemeMode, themeModes } from "@opencode/theme/tui"
import { getQuantumCodeClassicTheme } from "../../../src/theme"

test("selects complete light and dark themes independently", () => {
  const light = selectTheme(getQuantumCodeClassicTheme(), "light")
  const dark = selectTheme(getQuantumCodeClassicTheme(), "dark")
  expect(selectTheme(getQuantumCodeClassicTheme())).toEqual(light)
  expect(light.hue).toEqual(getQuantumCodeClassicTheme().light.hue)
  expect(dark.text).toEqual(getQuantumCodeClassicTheme().base.text)
  expect(dark.hue).toEqual(getQuantumCodeClassicTheme().dark.hue)
  expect(selectThemeMode(getQuantumCodeClassicTheme(), "dark")).toEqual({ theme: dark, mode: "dark" })
})

test("selects the available mode when the requested mode is missing", () => {
  const lightOnly = { base: getQuantumCodeClassicTheme().base, light: getQuantumCodeClassicTheme().light } as const
  const darkOnly = { base: getQuantumCodeClassicTheme().base, dark: getQuantumCodeClassicTheme().dark } as const

  expect(themeModes(lightOnly)).toEqual(["light"])
  expect(themeModes(darkOnly)).toEqual(["dark"])
  expect(supportsThemeMode(lightOnly, "light")).toBeTrue()
  expect(supportsThemeMode(lightOnly, "dark")).toBeFalse()
  expect(selectThemeMode(lightOnly, "dark")).toEqual({ theme: selectTheme(getQuantumCodeClassicTheme(), "light"), mode: "light" })
  expect(selectThemeMode(darkOnly, "light")).toEqual({ theme: selectTheme(getQuantumCodeClassicTheme(), "dark"), mode: "dark" })
})
