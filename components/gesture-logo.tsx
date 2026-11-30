import { cn } from "@/lib/utils"

export type LogoGesture = "move" | "wink-left" | "wink-right" | "open-mouth" | "smile" | "pucker" | "close-eyes" | "brows" | "intro" | "drag" | "scroll" | "dwell" | "point-click"

/**
 * Rostro de GestIA dentro del marco de enfoque, en trazo cian de seguimiento, animado según el gesto.
 * Las animaciones están en globals.css (clases gl-*). "Izquierdo" es el ojo del lado izquierdo
 * de la imagen, como en un espejo, igual que la cámara de la demo.
 */
/** Sin `gesture`, el logo queda quieto (barra de navegación, pie de página). */
export function GestureLogo({ gesture, className }: { gesture?: LogoGesture; className?: string }) {
  return (
    <svg
      // key: al cambiar de gesto se vuelve a montar y la animación arranca desde el principio
      key={gesture ?? "quieto"}
      viewBox="0 0 256 256"
      data-gesture={gesture}
      className={cn("gl", className)}
      aria-hidden="true"
    >
      <circle cx="128" cy="128" r="126" fill="var(--card)" stroke="var(--primary)" strokeOpacity="0.25" strokeWidth="1.5" />
      <circle cx="128" cy="128" r="104" fill="none" stroke="var(--primary)" strokeOpacity="0.12" strokeWidth="1" strokeDasharray="2 7" />
      {/* Anillo de permanencia: se llena cuando el gesto es «mantener el cursor quieto» */}
      <circle
        className="gl-dwell"
        cx="128"
        cy="128"
        r="114"
        fill="none"
        stroke="var(--primary)"
        strokeWidth="7"
        strokeLinecap="round"
        pathLength={100}
        strokeDasharray="100"
        strokeDashoffset="100"
        transform="rotate(-90 128 128)"
      />

      <g fill="none" stroke="var(--primary)" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round">
        {/* Marco de enfoque */}
        <path d="M72 100 V84 Q72 72 84 72 H100" />
        <path d="M156 72 H172 Q184 72 184 84 V100" />
        <path d="M72 156 V172 Q72 184 84 184 H100" />
        <path d="M156 184 H172 Q184 184 184 172 V156" />

        {/* Rostro: se mueve entero con el gesto de mover la cabeza */}
        <g className="gl-face">
          <g className="gl-brows" strokeWidth="7">
            <path d="M99 91 Q108 85 117 91" />
            <path d="M139 91 Q148 85 157 91" />
          </g>
          <circle className="gl-eye gl-eye-l" cx="108" cy="106" r="7.5" fill="var(--primary)" stroke="none" />
          <circle className="gl-eye gl-eye-r" cx="148" cy="106" r="7.5" fill="var(--primary)" stroke="none" />
          <path className="gl-smile" d="M100 136 Q128 166 156 136" />
          <circle className="gl-pucker" cx="128" cy="146" r="9" strokeWidth="8" />
          <ellipse className="gl-mouth-open" cx="128" cy="148" rx="15" ry="14" fill="var(--primary)" stroke="none" />
        </g>
      </g>
    </svg>
  )
}
