"use client"

import { useCallback, useEffect, useRef, useState, type CSSProperties, type RefObject } from "react"
import { Play, X } from "lucide-react"
import { GestureLogo, type LogoGesture } from "@/components/gesture-logo"

/** Animación de la carita para cada comando (por id de data/commands.ts). */
export const COMMAND_GESTURE: Record<string, LogoGesture> = {
  "move-pointer": "move",
  "left-click": "wink-left",
  "right-click": "wink-right",
  "double-click": "open-mouth",
  drag: "drag",
  "dwell-click": "dwell",
  scroll: "scroll",
  pause: "close-eyes",
  recenter: "brows",
  "virtual-keyboard": "point-click",
  phrases: "point-click",
}

const HOVER_DELAY_MS = 450 // dejar el cursor quieto sobre la tarjeta
const SHOW_MS = 4200 // tiempo que la demostración ocupa la tarjeta
const CLOSE_MS = 280

type Phase = "closed" | "open" | "closing"

/**
 * Estado de la demostración de una tarjeta: se abre al dejar el cursor sobre ella o al pulsar
 * «Ver gesto», ocupa toda la tarjeta unos segundos y se cierra sola.
 */
export function useGestureDemo(cardRef: RefObject<HTMLElement | null>, triggerRef: RefObject<HTMLElement | null>) {
  const [phase, setPhase] = useState<Phase>("closed")
  const [origin, setOrigin] = useState({ x: "85%", y: "30%" })
  const timers = useRef<number[]>([])
  const armed = useRef(true) // tras cerrarse por tiempo no se reabre hasta salir y volver a entrar

  const clear = () => {
    for (const t of timers.current) window.clearTimeout(t)
    timers.current = []
  }

  const close = useCallback(() => {
    clear()
    setPhase((p) => (p === "open" ? "closing" : p))
    timers.current.push(window.setTimeout(() => setPhase("closed"), CLOSE_MS))
  }, [])

  const open = useCallback(() => {
    clear()
    const card = cardRef.current?.getBoundingClientRect()
    const trigger = triggerRef.current?.getBoundingClientRect()
    if (card && trigger) {
      setOrigin({
        x: `${trigger.left + trigger.width / 2 - card.left}px`,
        y: `${trigger.top + trigger.height / 2 - card.top}px`,
      })
    }
    setPhase("open")
    timers.current.push(
      window.setTimeout(() => {
        armed.current = false
        close()
      }, SHOW_MS),
    )
  }, [cardRef, triggerRef, close])

  useEffect(() => clear, [])

  // Escape cierra la demostración abierta.
  useEffect(() => {
    if (phase !== "open") return
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close()
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [phase, close])

  const hoverProps = {
    onPointerEnter: (e: React.PointerEvent) => {
      if (e.pointerType !== "mouse") return
      armed.current = true
      clear()
      timers.current.push(window.setTimeout(() => armed.current && open(), HOVER_DELAY_MS))
    },
    onPointerLeave: () => {
      armed.current = true
      if (phase === "open") close()
      else clear()
    },
  }

  return { phase, origin, open, close, hoverProps }
}

/** Botón pequeño de la tarjeta que abre la demostración. */
export function GestureTrigger({
  label,
  onClick,
  buttonRef,
}: {
  label: string
  onClick: () => void
  buttonRef: RefObject<HTMLButtonElement | null>
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onClick}
      aria-label={`Ver el gesto: ${label}`}
      className="gesture-tile btn-tactile relative flex shrink-0 flex-col items-center gap-1 rounded-xl border border-border bg-background/60 p-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <span className="relative block size-12">
        <GestureLogo className="size-full opacity-70" />
        <span
          aria-hidden="true"
          className="absolute -bottom-0.5 -right-0.5 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_0_10px_rgba(56,189,248,0.6)]"
        >
          <Play className="size-2.5 fill-current" />
        </span>
      </span>
      <span aria-hidden="true" className="font-mono text-[0.6rem] uppercase tracking-[0.12em] text-muted-foreground">
        Ver gesto
      </span>
    </button>
  )
}

/** Demostración a tamaño de tarjeta: la carita grande hace el gesto unos segundos. */
export function GestureOverlay({
  phase,
  origin,
  gesture,
  gestureLabel,
  action,
  onClose,
}: {
  phase: Phase
  origin: { x: string; y: string }
  gesture: LogoGesture
  gestureLabel: string
  action: string
  onClose: () => void
}) {
  if (phase === "closed") return null
  return (
    <div
      role="dialog"
      aria-label={`Demostración del gesto ${gestureLabel}`}
      data-phase={phase}
      className="gesture-overlay absolute inset-0 z-20 flex flex-col overflow-hidden rounded-[inherit] bg-[#070c1a]/95 backdrop-blur-md"
      style={{ "--ox": origin.x, "--oy": origin.y, "--show": `${SHOW_MS}ms` } as CSSProperties}
    >
      <div aria-hidden="true" className="hud-grid pointer-events-none absolute inset-0" />

      <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between px-4 pt-3">
        <span className="tech-label flex items-center gap-2 text-primary">
          <span className="signal-dot size-1.5 rounded-full bg-primary" />
          Demostración
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar la demostración"
          className="btn-tactile -mr-1.5 flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-white/5 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="relative flex flex-1 flex-col items-center justify-center gap-2 px-4 pb-3 pt-8">
        <div className="gesture-overlay-face relative size-36 shrink-0">
          <GestureLogo gesture={gesture} className="size-full drop-shadow-[0_0_30px_rgba(56,189,248,0.35)]" />
          {/* Barrido de escaneo */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-full">
            <div className="scan-sweep h-1/3 w-full bg-gradient-to-b from-transparent via-primary/15 to-transparent" />
          </div>
        </div>

      <div className="gesture-overlay-text relative flex flex-col items-center gap-0.5 text-center">
        <p className="text-base font-semibold tracking-[-0.01em] text-foreground">{gestureLabel}</p>
        <p className="font-mono text-xs text-primary">→ {action}</p>
        <span className="mt-1.5 h-0.5 w-24 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
          <span className="gesture-overlay-timer block h-full w-full origin-left bg-primary" />
        </span>
      </div>
      </div>
    </div>
  )
}
