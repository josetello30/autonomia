"use client"

import { useEffect, useRef, useState } from "react"
import { GestureLogo } from "@/components/gesture-logo"
import { Menu, X, Hand, Search, HelpCircle, Play, KeyRound, CircleUser } from "lucide-react"

const LINKS = [
  { label: "Demo", href: "#simulador", icon: Play },
  { label: "Mis Gestos", href: "#mis-gestos", icon: Hand },
  { label: "Búsqueda de Comandos", href: "#busqueda", icon: Search },
  { label: "Cómo Funciona", href: "#como-funciona", icon: HelpCircle },
]

export function NavBar() {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState<string | null>(null)
  const progressRef = useRef<HTMLDivElement>(null)

  // Progreso de lectura (transform en rAF) y sección visible para marcar el enlace activo.
  useEffect(() => {
    let raf = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - window.innerHeight
        const p = max > 0 ? window.scrollY / max : 0
        if (progressRef.current) progressRef.current.style.transform = `scaleX(${p})`
      })
    }
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    const ids = LINKS.map((l) => l.href.slice(1))
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(`#${e.target.id}`)
      },
      { rootMargin: "-45% 0px -50% 0px" },
    )
    for (const id of ids) {
      const el = document.getElementById(id)
      if (el) io.observe(el)
    }
    return () => {
      window.removeEventListener("scroll", onScroll)
      cancelAnimationFrame(raf)
      io.disconnect()
    }
  }, [])

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/75 backdrop-blur-xl">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
        <a href="#top" className="flex items-center gap-2.5 focus-visible:outline-2 focus-visible:outline-ring">
          <span data-brand-logo className="block size-9 transition-opacity duration-200">
            <GestureLogo className="size-full" />
          </span>
          <span className="text-lg font-semibold tracking-[-0.02em] text-foreground">
            Gest<span className="text-primary">IA</span>
          </span>
        </a>

        <ul className="hidden items-center gap-1 md:flex">
          {LINKS.map(({ label, href, icon: Icon }) => (
            <li key={href}>
              <a
                href={href}
                aria-current={active === href ? "true" : undefined}
                className="nav-link relative flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground aria-[current=true]:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {label}
                <span aria-hidden="true" className="nav-link-bar absolute inset-x-3 -bottom-[15px] h-px bg-primary shadow-[0_0_8px_var(--primary)]" />
              </a>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-2">
          <a
            href="/cuenta"
            className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            <CircleUser className="h-4 w-4" aria-hidden="true" />
            Mi cuenta
          </a>
          <a
            href="/cuenta/comprar"
            className="hidden items-center gap-2 btn-tactile rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-[#5cc8fa] focus-visible:outline-2 focus-visible:outline-ring sm:flex"
          >
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            Adquirir licencia
          </a>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
          className="flex h-10 w-10 items-center justify-center rounded-lg text-foreground transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring md:hidden"
          aria-label={open ? "Cerrar menú" : "Abrir menú"}
          aria-expanded={open}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      {open && (
        <ul className="border-t border-border px-4 py-2 md:hidden">
          {LINKS.map(({ label, href, icon: Icon }) => (
            <li key={href}>
              <a
                href={href}
                onClick={() => setOpen(false)}
                className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {label}
              </a>
            </li>
          ))}
        </ul>
      )}
      <div ref={progressRef} aria-hidden="true" className="nav-progress absolute inset-x-0 bottom-[-1px] h-px bg-gradient-to-r from-primary/0 via-primary to-primary" />
    </header>
  )
}
