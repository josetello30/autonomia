"use client"

import { useEffect, useRef, useState } from "react"
import type { EyeSphereHandle } from "@/lib/eye-sphere/scene"
import { cn } from "@/lib/utils"

/**
 * Esfera 3D del inicio dentro de un visor biométrico: gira sola, sigue al mouse, se arrastra para
 * girarla 360° y parpadea. El HUD alrededor muestra la orientación estimada en tiempo real.
 * Three.js se carga solo en el navegador.
 */
export function EyeSphere({ className }: { className?: string }) {
  const frameRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const yawRef = useRef<HTMLSpanElement>(null)
  const pitchRef = useRef<HTMLSpanElement>(null)
  const reticleRef = useRef<HTMLDivElement>(null)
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

  // Lecturas del HUD: orientación según el puntero, sin re-renderizar React.
  useEffect(() => {
    const frame = frameRef.current
    if (!frame) return
    frame.style.setProperty("--hud-h", `${frame.clientHeight}px`)
    let raf = 0
    const target = { x: 0, y: 0 }
    const smooth = { x: 0, y: 0 }
    const onMove = (e: PointerEvent) => {
      const rect = frame.getBoundingClientRect()
      target.x = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1))
      target.y = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1))
    }
    const tick = () => {
      raf = requestAnimationFrame(tick)
      smooth.x += (target.x - smooth.x) * 0.12
      smooth.y += (target.y - smooth.y) * 0.12
      const yaw = smooth.x * 32
      const pitch = -smooth.y * 24
      if (yawRef.current) yawRef.current.textContent = `${yaw >= 0 ? "+" : "−"}${Math.abs(yaw).toFixed(1).padStart(4, "0")}°`
      if (pitchRef.current) pitchRef.current.textContent = `${pitch >= 0 ? "+" : "−"}${Math.abs(pitch).toFixed(1).padStart(4, "0")}°`
      if (reticleRef.current) {
        reticleRef.current.style.transform = `translate(${smooth.x * 18}px, ${smooth.y * 14}px)`
      }
    }
    window.addEventListener("pointermove", onMove, { passive: true })
    raf = requestAnimationFrame(tick)
    return () => {
      window.removeEventListener("pointermove", onMove)
      cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <div ref={frameRef} className={cn("hud-frame hud-boot relative w-full min-w-0", className)}>
      {/* Esquinas del visor */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <span data-c="tl" className="hud-corner absolute left-0 top-0 size-6 border-l border-t border-primary/60" />
        <span data-c="tr" className="hud-corner absolute right-0 top-0 size-6 border-r border-t border-primary/60" />
        <span data-c="bl" className="hud-corner absolute bottom-0 left-0 size-6 border-b border-l border-primary/60" />
        <span data-c="br" className="hud-corner absolute bottom-0 right-0 size-6 border-b border-r border-primary/60" />
        {/* Barrido único de calibración */}
        <span className="hud-calibrate absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary to-transparent shadow-[0_0_12px_var(--primary)]" />
      </div>

      {/* Lecturas superiores */}
      <div
        aria-hidden="true"
        className="hud-readout tech-label pointer-events-none absolute inset-x-4 top-3 z-10 flex items-center justify-between text-muted-foreground"
      >
        <span className="flex items-center gap-2">
          <span className="signal-dot size-1.5 rounded-full bg-primary" />
          <span className="relative">
            <span className="hud-lock-label hud-lock-off inline-block text-primary">Seguimiento activo</span>
            <span className="hud-lock-label hud-lock-on absolute left-0 top-0 inline-block whitespace-nowrap text-foreground">Rostro fijado</span>
          </span>
        </span>
        <span>Visor 3D</span>
      </div>

      {/* Retícula central que sigue al puntero */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
        <div ref={reticleRef} className="relative size-[68%] max-h-[340px] max-w-[340px] will-change-transform">
          <svg viewBox="0 0 200 200" className="hud-ring size-full text-primary/35">
            <g className="hud-ring-spin">
              <circle cx="100" cy="100" r="98" fill="none" stroke="currentColor" strokeWidth="0.6" strokeDasharray="2 6" />
              <path d="M100 0v10M100 190v10M0 100h10M190 100h10" stroke="currentColor" strokeWidth="1" />
            </g>
            <circle cx="100" cy="100" r="86" fill="none" stroke="currentColor" strokeWidth="1.2" strokeDasharray="40 230" strokeLinecap="round" />
          </svg>
        </div>
      </div>

      {/* Canvas 3D */}
      <div
        ref={containerRef}
        className="hud-stage relative size-full overflow-hidden"
        role="img"
        aria-label="Esfera 3D azul con malla de escaneo y un ojo que sigue al mouse; se puede arrastrar para girarla"
      >
        {status === "loading" && (
          <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
            <div className="size-40 animate-pulse rounded-full border border-primary/30 bg-primary/10" />
          </div>
        )}
      </div>

      {/* Lecturas inferiores */}
      <div
        aria-hidden="true"
        className="hud-readout tech-label pointer-events-none absolute inset-x-4 bottom-3 z-10 flex items-end justify-between text-muted-foreground"
      >
        <span className="flex flex-col gap-1">
          <span>
            Yaw <span ref={yawRef} className="tabular-nums text-foreground">+00.0°</span>
          </span>
          <span>
            Pitch <span ref={pitchRef} className="tabular-nums text-foreground">+00.0°</span>
          </span>
        </span>
        <span className="text-right">
          Arrastra para girar
          <br />
          <span className="text-primary">Procesamiento local</span>
        </span>
      </div>
    </div>
  )
}
