import { Plugin } from "@opencode/plugin/tui"
import { createMermaidCodeBlockRenderer } from "./markdown.js"
import { resolveQuantumCodeDiagramPalette } from "./palette.js"

export default Plugin.define({
  id: "opencode.merman",
  setup(context) {
    context.markdown.registerCodeBlockRenderer(
      "mermaid",
      createMermaidCodeBlockRenderer(context.renderer, () => ({
        colors: resolveQuantumCodeDiagramPalette(context.theme, context.themeMode),
      })),
    )
  },
})
