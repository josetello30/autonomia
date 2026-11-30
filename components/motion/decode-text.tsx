"use client"

import { useEffect, useRef, useState } from "react"
import { prefersReducedMotion, useInView } from "./use-in-view"

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/·<>#"

/**
 * Texto técnico que se «decodifica» letra por letra al entrar en pantalla o al cambiar `text`.
 * El texto real está siempre en el DOM para lectores de pantalla; lo animado es aria-hidden.
 */
export function DecodeText({ text, className, duration = 520 }: { text: string; className?: string; duration?: number }) {
  const [ref, inView] = useInView<HTMLSpanElement>()
  const [shown, setShown] = useState(text)
  const raf = useRef(0)

  useEffect(() => {
    if (!inView || prefersReducedMotion()) {
      setShown(text)
      return
    }
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      const fixed = Math.floor(t * text.length)
      let out = ""
      for (let i = 0; i < text.length; i++) {
        const ch = text[i]
        out += i < fixed || ch === " " ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0]
      }
      setShown(out)
      if (t < 1) raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf.current)
  }, [text, inView, duration])

  return (
    <span ref={ref} className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{inView ? shown : text.replace(/\S/g, " ")}</span>
    </span>
  )
}
