"use client"

import { useEffect, useRef, useState } from "react"
import { GestureLogo } from "@/components/gesture-logo"

const SEEN_KEY = "gestia-intro-vista"
const GESTURES_MS = 1450 // la carita hace los gestos principales
const FLIGHT_MS = 720 // viaja hasta el logo de la barra de navegación

/**
 * Animación de apertura: la carita de GestIA hace los gestos principales (girar la cabeza,
 * guiños, abrir la boca, sonreír y levantar las cejas) y luego vuela hasta el logo de la barra
 * mientras aparece el inicio. Se muestra una vez por sesión y nunca con «reducir movimiento»
 * (lo decide el script de app/layout.tsx antes de pintar, para que no parpadee).
 * Un clic o una tecla la saltan.
 */
export function IntroSplash() {
  const [done, setDone] = useState(false)
  const logoRef = useRef<HTMLDivElement>(null)
  const bgRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const html = document.documentElement
    if (!html.classList.contains("intro-playing")) {
      setDone(true)
      return
    }

    let finished = false
    const timers: number[] = []
    const animations: Animation[] = []

    const finish = () => {
      if (finished) return
      finished = true
      html.classList.remove("intro-playing", "intro-flying")
      try {
        sessionStorage.setItem(SEEN_KEY, "1")
      } catch {
        // Sin almacenamiento: se volverá a ver en la próxima carga, no pasa nada.
      }
      setDone(true)
    }

    const fly = () => {
      const logo = logoRef.current
      const bg = bgRef.current
      const target = document.querySelector<HTMLElement>("[data-brand-logo]")
      // La página empieza su propia entrada mientras la carita viaja.
      html.classList.remove("intro-playing")
      html.classList.add("intro-flying")
      if (!logo || !bg || !target) return finish()

      const from = logo.getBoundingClientRect()
      const to = target.getBoundingClientRect()
      const dx = to.left + to.width / 2 - (from.left + from.width / 2)
      const dy = to.top + to.height / 2 - (from.top + from.height / 2)
      const scale = to.width / from.width

      const flight = logo.animate(
        [{ transform: "none" }, { transform: `translate(${dx}px, ${dy}px) scale(${scale})` }],
        { duration: FLIGHT_MS, easing: "cubic-bezier(0.77, 0, 0.175, 1)", fill: "forwards" },
      )
      const fade = bg.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 520,
        delay: 120,
        easing: "cubic-bezier(0.23, 1, 0.32, 1)",
        fill: "forwards",
      })
      animations.push(flight, fade)
      flight.onfinish = finish
    }

    const skip = () => {
      for (const t of timers) window.clearTimeout(t)
      for (const a of animations) a.cancel()
      finish()
    }

    timers.push(window.setTimeout(fly, GESTURES_MS))
    window.addEventListener("keydown", skip, { once: true })
    return () => {
      for (const t of timers) window.clearTimeout(t)
      window.removeEventListener("keydown", skip)
    }
  }, [])

  if (done) return null

  return (
    <div
      className="intro-overlay fixed inset-0 z-[100] flex items-center justify-center"
      aria-hidden="true"
      onClick={() => window.dispatchEvent(new KeyboardEvent("keydown"))}
    >
      <div ref={bgRef} className="absolute inset-0 bg-background">
        <div className="hud-grid absolute inset-0" />
      </div>
      <div ref={logoRef} className="relative size-40 will-change-transform sm:size-56">
        <GestureLogo gesture="intro" className="size-full drop-shadow-[0_0_40px_rgba(56,189,248,0.35)]" />
      </div>
    </div>
  )
}
