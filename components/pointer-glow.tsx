"use client"

import { useEffect } from "react"

/**
 * Iluminación direccional: en los elementos con [data-glow] guarda la posición del puntero
 * (--mx / --my) para que el brillo de globals.css la siga. Un solo listener para toda la página.
 */
export function PointerGlow() {
  useEffect(() => {
    if (!window.matchMedia("(hover: hover)").matches) return
    const onMove = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.("[data-glow]") as HTMLElement | null
      if (!el) return
      const rect = el.getBoundingClientRect()
      el.style.setProperty("--mx", `${e.clientX - rect.left}px`)
      el.style.setProperty("--my", `${e.clientY - rect.top}px`)
    }
    document.addEventListener("pointermove", onMove, { passive: true })
    return () => document.removeEventListener("pointermove", onMove)
  }, [])
  return null
}
