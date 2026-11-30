"use client"

import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react"
import { DecodeText } from "@/components/motion/decode-text"
import { GestureLogo, type LogoGesture } from "@/components/gesture-logo"
import { cn } from "@/lib/utils"

interface Command {
  gesture: string
  action: string
  description: string
  animation: LogoGesture
}

// Gestos por defecto de la app de escritorio (se pueden reasignar en la pestaña Mapeo).
const COMMANDS: Command[] = [
  {
    gesture: "Mover la cabeza",
    action: "Mover el cursor",
    description: "Gira la cabeza hacia donde quieras ir y el puntero te sigue por la pantalla.",
    animation: "move",
  },
  {
    gesture: "Guiño izquierdo",
    action: "Clic",
    description: "Cierra solo el ojo izquierdo un instante para hacer clic donde está el cursor. Un parpadeo natural no cuenta.",
    animation: "wink-left",
  },
  {
    gesture: "Guiño derecho",
    action: "Clic derecho",
    description: "Un guiño con el ojo derecho abre el menú contextual de lo que tienes debajo del cursor.",
    animation: "wink-right",
  },
  {
    gesture: "Abrir la boca",
    action: "Doble clic",
    description: "Abre archivos y programas abriendo la boca. Al hablar no se activa: espera a que termines.",
    animation: "open-mouth",
  },
  {
    gesture: "Sonreír",
    action: "Arrastrar y soltar",
    description: "Una sonrisa agarra el elemento, mueves la cabeza para llevarlo y otra sonrisa lo suelta.",
    animation: "smile",
  },
  {
    gesture: "Fruncir los labios",
    action: "Desplazar",
    description: "Activa el modo desplazamiento: aleja la cabeza del centro para recorrer páginas; repite el gesto para salir.",
    animation: "pucker",
  },
  {
    gesture: "Cerrar los ojos",
    action: "Pausar",
    description: "Pausa el control para descansar o conversar sin activar acciones; repite el gesto para seguir.",
    animation: "close-eyes",
  },
  {
    gesture: "Levantar las cejas",
    action: "Recentrar",
    description: "Toma tu postura actual como el centro de la pantalla, útil si cambiaste de posición en la silla.",
    animation: "brows",
  },
]

const pad = (n: number) => String(n).padStart(2, "0")

/**
 * Consola de comandos faciales: lista de gestos a la izquierda y una vista previa en vivo a la
 * derecha. Responde al instante al pasar el puntero, al enfocar con Tab o con las flechas.
 * No avanza sola: el usuario decide qué gesto ver.
 */
export function GestureConsole() {
  const [index, setIndex] = useState(0)
  const itemsRef = useRef<(HTMLButtonElement | null)[]>([])
  const indicatorRef = useRef<HTMLSpanElement>(null)
  const current = COMMANDS[index]

  // Indicador que se desliza hasta el comando activo (transform, no top).
  useLayoutEffect(() => {
    const place = () => {
      const item = itemsRef.current[index]
      const bar = indicatorRef.current
      if (!item || !bar) return
      bar.style.transform = `translateY(${item.offsetTop}px)`
      bar.style.height = `${item.offsetHeight}px`
    }
    place()
    window.addEventListener("resize", place)
    return () => window.removeEventListener("resize", place)
  }, [index])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const keys: Record<string, number> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }
    let next: number | null = null
    if (e.key in keys) next = (index + keys[e.key] + COMMANDS.length) % COMMANDS.length
    if (e.key === "Home") next = 0
    if (e.key === "End") next = COMMANDS.length - 1
    if (next === null) return
    e.preventDefault()
    setIndex(next)
    itemsRef.current[next]?.focus()
  }

  return (
    <div className="surface overflow-hidden rounded-2xl">
      {/* Barra de la consola */}
      <div className="tech-label flex items-center justify-between border-b border-border px-5 py-3 text-muted-foreground">
        <span className="flex items-center gap-2">
          <span className="signal-dot size-1.5 rounded-full bg-primary" aria-hidden="true" />
          Consola de comandos faciales
        </span>
        <span className="hidden sm:inline">8 gestos · reasignables en la app</span>
      </div>

      <div className="grid md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        {/* Lista de comandos */}
        <div
          role="tablist"
          aria-label="Gestos faciales de GestIA"
          aria-orientation="vertical"
          onKeyDown={onKeyDown}
          className="relative flex flex-col border-border p-2 md:border-r"
        >
          <span
            ref={indicatorRef}
            aria-hidden="true"
            className="console-indicator pointer-events-none absolute inset-x-2 top-0 rounded-lg border border-primary/25 bg-primary/10"
          >
            <span className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-primary shadow-[0_0_10px_var(--primary)]" />
          </span>
          {COMMANDS.map((cmd, i) => {
            const active = i === index
            return (
              <button
                key={cmd.gesture}
                ref={(el) => {
                  itemsRef.current[i] = el
                }}
                type="button"
                role="tab"
                id={`gesto-${i}`}
                aria-selected={active}
                aria-controls="gesto-vista"
                tabIndex={active ? 0 : -1}
                onClick={() => setIndex(i)}
                onPointerEnter={(e) => e.pointerType === "mouse" && setIndex(i)}
                onFocus={() => setIndex(i)}
                className={cn(
                  "group relative grid min-h-11 grid-cols-[2.25rem_minmax(0,1fr)] items-center gap-x-3 gap-y-0.5 sm:grid-cols-[2.25rem_minmax(0,1fr)_auto] rounded-lg px-3 py-2.5 text-left transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring",
                  active ? "" : "hover:bg-white/[0.03]",
                )}
              >
                <span className={cn("font-mono text-xs tabular-nums", active ? "text-primary" : "text-muted-foreground")}>
                  {pad(i + 1)}
                </span>
                <span className={cn("truncate text-[0.95rem] font-medium", active ? "text-foreground" : "text-foreground/80")}>
                  {cmd.gesture}
                </span>
                <span
                  className={cn(
                    "col-start-2 font-mono text-xs transition-colors sm:col-start-3 sm:row-start-1",
                    active ? "text-primary" : "text-muted-foreground group-hover:text-foreground/80",
                  )}
                >
                  → {cmd.action}
                </span>
              </button>
            )
          })}
        </div>

        {/* Vista previa en vivo */}
        <div
          id="gesto-vista"
          role="tabpanel"
          aria-labelledby={`gesto-${index}`}
          className="relative order-first flex flex-col items-center justify-center gap-6 overflow-hidden border-b border-border px-6 py-8 sm:px-10 md:order-none md:border-b-0"
        >
          <div aria-hidden="true" className="hud-grid pointer-events-none absolute inset-0" />
          <div className="relative">
            <GestureLogo key={current.animation} gesture={current.animation} className="console-face size-32 sm:size-48" />
            {/* Barrido de escaneo sobre el rostro */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-full">
              <div className="scan-sweep h-1/3 w-full bg-gradient-to-b from-transparent via-primary/15 to-transparent" />
            </div>
          </div>

          <div key={current.gesture} className="console-preview relative flex w-full flex-col gap-2" aria-live="polite">
            <p className="tech-label text-muted-foreground">
              Gesto {pad(index + 1)}/{pad(COMMANDS.length)} · <DecodeText text={current.action} className="text-primary" duration={320} />
            </p>
            <p className="text-pretty text-[0.95rem] leading-relaxed text-foreground/85">{current.description}</p>
          </div>
        </div>
      </div>
    </div>
  )
}
