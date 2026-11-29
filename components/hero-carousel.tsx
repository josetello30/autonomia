"use client"

import { useCallback, useEffect, useState } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { GestureLogo, type LogoGesture } from "@/components/gesture-logo"

interface Slide {
  gesture: string
  action: string
  description: string
  animation: LogoGesture
}

// Gestos por defecto de la app de escritorio (se pueden reasignar en la pestaña Mapeo).
const SLIDES: Slide[] = [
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

const INTERVAL_MS = 4500

export function HeroCarousel() {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)

  const go = useCallback((dir: number) => {
    setIndex((prev) => (prev + dir + SLIDES.length) % SLIDES.length)
  }, [])

  useEffect(() => {
    if (paused) return
    const timer = setInterval(() => setIndex((p) => (p + 1) % SLIDES.length), INTERVAL_MS)
    return () => clearInterval(timer)
  }, [paused, index])

  const slide = SLIDES[index]

  return (
    <div className="relative" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <div
        className="overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-card to-muted"
        role="region"
        aria-roledescription="carrusel"
        aria-label="Ejemplos de interacción por gestos"
      >
        <div className="mx-auto flex max-w-3xl flex-col items-center gap-6 px-14 py-10 text-center sm:flex-row sm:gap-10 sm:py-12 sm:text-left">
          <GestureLogo
            gesture={slide.animation}
            className="size-32 shrink-0 drop-shadow-[0_12px_24px_rgba(255,106,43,0.3)] sm:size-40"
          />

          {/* key: el texto entra con un fundido cada vez que cambia el gesto */}
          <div key={slide.gesture} className="flex min-w-0 flex-col gap-2 animate-in fade-in slide-in-from-right-4 duration-500" aria-live="polite">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Gesto {index + 1} de {SLIDES.length}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-x-2 text-2xl font-bold sm:justify-start sm:text-3xl">
              <span className="text-foreground">{slide.gesture}</span>
              <span className="text-primary">{"="}</span>
              <span className="text-primary">{slide.action}</span>
            </div>
            <p className="max-w-md text-pretty text-muted-foreground">{slide.description}</p>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={() => go(-1)}
        aria-label="Gesto anterior"
        className="absolute left-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background/80 text-foreground backdrop-blur transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:outline-2 focus-visible:outline-ring"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <button
        type="button"
        onClick={() => go(1)}
        aria-label="Siguiente gesto"
        className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background/80 text-foreground backdrop-blur transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:outline-2 focus-visible:outline-ring"
      >
        <ChevronRight className="h-5 w-5" />
      </button>

      <div className="mt-4 flex justify-center gap-2">
        {SLIDES.map((s, i) => (
          <button
            key={s.gesture}
            type="button"
            onClick={() => setIndex(i)}
            aria-label={`Ir al gesto ${i + 1}: ${s.gesture}`}
            aria-current={i === index}
            className={`h-2.5 rounded-full transition-all ${
              i === index ? "w-8 bg-primary" : "w-2.5 bg-secondary hover:bg-muted-foreground"
            }`}
          />
        ))}
      </div>
    </div>
  )
}
