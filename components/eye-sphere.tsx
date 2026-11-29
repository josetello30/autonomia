"use client"

import { useEffect, useRef, useState } from "react"
import { Eye, RotateCw, Moon, Sun, ScanEye, EyeClosed } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import type { EyeSphereHandle } from "@/lib/eye-sphere/scene"
import { cn } from "@/lib/utils"

/**
 * Esfera 3D interactiva del inicio: sigue el cursor con la mirada, parpadea sola, se puede girar
 * 360° arrastrando y tiene una barra de controles (seguir cursor, rotación automática, parpadear,
 * fondo oscuro y restablecer vista). Three.js se carga solo en el navegador.
 */
export function EyeSphere({ className }: { className?: string }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<EyeSphereHandle | null>(null)
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading")
  const [followCursor, setFollowCursor] = useState(true)
  const [autoRotate, setAutoRotate] = useState(false)
  const [darkTheme, setDarkTheme] = useState(false)

  // Valores iniciales para crear la escena sin volver a crearla cuando cambian los estados.
  const initial = useRef({ followCursor, autoRotate, darkTheme })

  useEffect(() => {
    let cancelled = false
    const container = containerRef.current
    if (!container) return

    import("@/lib/eye-sphere/scene")
      .then(({ createEyeSphere }) => {
        if (cancelled) return
        sceneRef.current = createEyeSphere(container, initial.current)
        setStatus("ready")
      })
      .catch((err) => {
        console.error("Error al iniciar la esfera 3D:", err)
        if (!cancelled) setStatus("error")
      })

    return () => {
      cancelled = true
      sceneRef.current?.dispose()
      sceneRef.current = null
    }
  }, [])

  const toggleFollow = () => {
    const next = !followCursor
    setFollowCursor(next)
    sceneRef.current?.setFollowCursor(next)
  }
  const toggleAutoRotate = () => {
    const next = !autoRotate
    setAutoRotate(next)
    sceneRef.current?.setAutoRotate(next)
  }
  const toggleTheme = () => {
    const next = !darkTheme
    setDarkTheme(next)
    sceneRef.current?.setDarkTheme(next)
  }

  return (
    <div
      className={cn(
        "relative flex flex-col overflow-hidden rounded-3xl transition-colors duration-500",
        darkTheme ? "bg-[#141416]" : "bg-transparent",
        className,
      )}
    >
      <p
        className={cn(
          "pointer-events-none absolute inset-x-0 top-3 z-10 hidden text-center text-xs transition-colors sm:block",
          darkTheme ? "text-zinc-100/45" : "text-foreground/45",
        )}
      >
        Arrastra para girarla 360° · Haz clic y usa la rueda para acercar
      </p>

      <div
        ref={containerRef}
        className="relative min-h-0 flex-1 cursor-grab active:cursor-grabbing"
        role="img"
        aria-label="Esfera naranja en 3D con un ojo blanco que sigue el cursor y parpadea"
      >
        {status === "loading" && (
          <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
            <div className="size-40 animate-pulse rounded-full bg-primary/25" />
          </div>
        )}
        {status === "error" && (
          <div className="absolute inset-0 flex items-center justify-center p-6 text-center">
            <p className={cn("max-w-xs text-sm", darkTheme ? "text-zinc-300" : "text-muted-foreground")}>
              No se pudo iniciar la vista 3D. Tu navegador no es compatible con WebGL.
            </p>
          </div>
        )}
      </div>

      <div className="relative z-10 flex justify-center px-2 pb-3">
        <div
          role="toolbar"
          aria-label="Controles de la esfera 3D"
          className={cn(
            "flex max-w-full flex-wrap items-center justify-center gap-1 rounded-full border p-1.5 backdrop-blur-xl transition-colors duration-500",
            darkTheme
              ? "border-white/10 bg-[#1c1c20]/80 shadow-[0_16px_40px_-8px_rgba(0,0,0,0.55)]"
              : "border-foreground/10 bg-white/70 shadow-[0_12px_36px_-8px_rgba(28,25,23,0.12)]",
          )}
        >
          <PillButton
            dark={darkTheme}
            active={followCursor}
            onClick={toggleFollow}
            icon={Eye}
            label="Seguir"
            title="El ojo y la esfera siguen el movimiento del cursor"
          />
          <PillButton
            dark={darkTheme}
            active={autoRotate}
            onClick={toggleAutoRotate}
            icon={RotateCw}
            label="Rotar"
            title="Activar o desactivar la rotación continua"
          />
          <PillButton
            dark={darkTheme}
            onClick={() => sceneRef.current?.blink()}
            icon={EyeClosed}
            label="Parpadear"
            title="Hacer parpadear el ojo"
          />
          <span className={cn("mx-0.5 hidden h-5 w-px sm:block", darkTheme ? "bg-white/15" : "bg-foreground/15")} />
          <PillButton
            dark={darkTheme}
            onClick={toggleTheme}
            icon={darkTheme ? Sun : Moon}
            label={darkTheme ? "Claro" : "Oscuro"}
            title={darkTheme ? "Cambiar a fondo claro" : "Cambiar a fondo oscuro"}
            pressed={darkTheme}
          />
          <PillButton
            dark={darkTheme}
            onClick={() => sceneRef.current?.resetView()}
            icon={ScanEye}
            label="Centrar"
            title="Centrar la cámara nuevamente en el ojo"
          />
        </div>
      </div>
    </div>
  )
}

function PillButton({
  dark,
  active,
  pressed,
  onClick,
  icon: Icon,
  label,
  title,
}: {
  dark: boolean
  active?: boolean
  pressed?: boolean
  onClick: () => void
  icon: LucideIcon
  label: string
  title: string
}) {
  const isToggle = active !== undefined || pressed !== undefined
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={label}
      aria-pressed={isToggle ? Boolean(active ?? pressed) : undefined}
      className={cn(
        "flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2 sm:px-2.5 xl:px-3 text-xs font-medium transition-all duration-200 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:text-[13px]",
        active
          ? "bg-primary text-primary-foreground shadow-[0_4px_14px_rgba(255,106,43,0.36)] hover:bg-[#f25b1c]"
          : dark
            ? "text-zinc-300 hover:bg-white/10 hover:text-white"
            : "text-[#3a3531] hover:bg-foreground/5 hover:text-foreground",
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      <span className="hidden sm:inline">{label}</span>
    </button>
  )
}
