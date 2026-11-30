import type { ReactNode } from "react"

/**
 * Divide un título en palabras que suben desde una máscara, escalonadas.
 * `parts`: trozos de texto; los que llevan className se pintan (ej. la palabra en cian).
 */
export function SplitWords({ parts, delay = 120 }: { parts: { text: string; className?: string }[]; delay?: number }) {
  let i = 0
  const nodes: ReactNode[] = []
  for (const part of parts) {
    for (const word of part.text.split(" ").filter(Boolean)) {
      const d = delay + i * 55
      nodes.push(
        <span key={i} className="word-mask" aria-hidden="true">
          <span className={`word-rise ${part.className ?? ""}`} style={{ animationDelay: `${d}ms` }}>
            {word}
          </span>
        </span>,
        " ",
      )
      i++
    }
  }
  return (
    <>
      <span className="sr-only">{parts.map((p) => p.text).join("")}</span>
      {nodes}
    </>
  )
}
