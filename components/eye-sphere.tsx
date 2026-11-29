"use client"

import { useEffect, useRef, useState } from "react"
import type { EyeSphereHandle } from "@/lib/eye-sphere/scene"
import { cn } from "@/lib/utils"

/**
 * Esfera 3D del inicio: gira sola, sigue al mouse, se arrastra para girarla 360° y parpadea.
 * Three.js se carga solo en el navegador.
 */
export function EyeSphere({ className }: { className?: string }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading")

  useEffect(() => {
    let cancelled = false
    let handle: EyeSphereHandle | null = null
    const container = containerRef.current
    if (!container) return

    import("@/lib/eye-sphere/scene")
      .then(({ createEyeSphere }) => {
        if (cancelled) return
        handle = createEyeSphere(container)
        setStatus("ready")
      })
      .catch((err) => {
        console.error("Error al iniciar la esfera 3D:", err)
        if (!cancelled) setStatus("error")
      })

    return () => {
      cancelled = true
      handle?.dispose()
    }
  }, [])

  return (
    <div
      ref={containerRef}
      className={cn("relative w-full min-w-0 overflow-hidden", className)}
      role="img"
      aria-label="Esfera naranja en 3D con un ojo que sigue al mouse y parpadea"
    >
      {status === "loading" && (
        <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
          <div className="size-40 animate-pulse rounded-full bg-primary/25" />
        </div>
      )}
    </div>
  )
}
