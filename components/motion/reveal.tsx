"use client"

import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { useInView } from "./use-in-view"

/**
 * Entrada única al llegar a la sección: los hijos directos suben 12px y se enfocan,
 * escalonados 60ms. Solo para encabezados y bloques principales, nunca para cada tarjeta.
 */
export function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  const [ref, inView] = useInView<HTMLDivElement>()
  return (
    <div ref={ref} data-inview={inView || undefined} className={cn("reveal", className)}>
      {children}
    </div>
  )
}
