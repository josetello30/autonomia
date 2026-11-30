"use client"

import { useEffect, useRef, type CSSProperties } from "react"
import { Camera, BrainCircuit, Sparkles } from "lucide-react"
import { Reveal } from "@/components/motion/reveal"
import { DecodeText } from "@/components/motion/decode-text"

const STEPS = [
  {
    icon: Camera,
    title: "Detección facial",
    text: "La cámara captura tus gestos faciales en tiempo real mediante un modelo de reconocimiento óptico.",
  },
  {
    icon: BrainCircuit,
    title: "Análisis con IA",
    text: "La IA interpreta la intención detrás del gesto y la traduce a una acción concreta del sistema.",
  },
  {
    icon: Sparkles,
    title: "Acción ejecutada",
    text: "El dispositivo responde al instante: navegar, comunicar, reproducir o pedir ayuda, sin usar las manos.",
  },
]

export function HowItWorks() {
  // Ancho real del riel para que el pulso llegue justo al tercer paso.
  const trackRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = trackRef.current
    if (!el) return
    const set = () => el.style.setProperty("--track-w", `${el.clientWidth}px`)
    set()
    const ro = new ResizeObserver(set)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  return (
    <section id="como-funciona" className="scroll-mt-24">
      <Reveal className="mb-8 flex flex-col gap-2">
        <p className="tech-label text-primary"><DecodeText text="Proceso" /></p>
        <h2 className="text-3xl font-semibold tracking-[-0.02em] text-foreground sm:text-4xl">Cómo funciona</h2>
        <p className="max-w-2xl text-muted-foreground">
          Tres pasos para controlar tus dispositivos con total autonomía usando solo tu rostro.
        </p>
      </Reveal>
      <div className="relative">
      {/* Riel con un pulso que recorre los tres pasos (de la cámara a la acción) */}
      <div ref={trackRef} aria-hidden="true" className="step-track pointer-events-none absolute inset-x-6 top-[46px] z-10 hidden h-px md:block">
        <span className="step-pulse absolute -left-1 -top-[3px] block size-[7px] rounded-full bg-primary shadow-[0_0_14px_3px_rgba(56,189,248,0.7)]" />
      </div>
      <div className="relative grid grid-cols-1 gap-5 md:grid-cols-3">
        {STEPS.map(({ icon: Icon, title, text }, i) => (
          <div
            key={title}
            className="surface lift flex flex-col gap-4 rounded-2xl p-6"
          >
            <span className="flex items-center justify-between">
            <span className="step-icon relative z-20 flex h-11 w-11 items-center justify-center rounded-lg border border-primary/40 bg-[#0b1a2e] text-primary"
              style={{ "--glow-delay": `${i * 1.2}s` } as CSSProperties}>
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="relative z-20 rounded bg-card px-1.5 font-mono text-xs text-muted-foreground">{String(i + 1).padStart(2, "0")} / 03</span>
            </span>
            <h3 className="text-lg font-semibold text-foreground">{title}</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">{text}</p>
          </div>
        ))}
      </div>
      </div>
    </section>
  )
}
