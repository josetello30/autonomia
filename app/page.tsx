import Link from "next/link"
import { ArrowRight, KeyRound, Play } from "lucide-react"
import { NavBar } from "@/components/nav-bar"
import { GestureConsole } from "@/components/gesture-console"
import { EyeSphere } from "@/components/eye-sphere"
import { CommandExplorer } from "@/components/command-explorer"
import { HowItWorks } from "@/components/how-it-works"
import { GestureDemo } from "@/components/demo/gesture-demo"
import { DownloadSection } from "@/components/download-section"
import { Footer } from "@/components/footer"
import { publicDownload } from "@/lib/download"
import { SplitWords } from "@/components/motion/split-words"
import { DecodeText } from "@/components/motion/decode-text"
import { Reveal } from "@/components/motion/reveal"
import { IntroSplash } from "@/components/intro-splash"

export default function Page() {
  const download = publicDownload()

  return (
    <div id="top" className="flex min-h-screen flex-col bg-background">
      <IntroSplash />
      <NavBar />

      <main className="flex-1">
        {/* Hero: visor biométrico con la esfera 3D interactiva */}
        <section className="relative overflow-hidden">
          <div aria-hidden="true" className="hud-grid pointer-events-none absolute inset-0" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-40 right-[-10%] size-[640px] rounded-full bg-primary/10 blur-[120px]"
          />

          <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-10 sm:px-6 sm:pt-14 lg:grid-cols-[1.05fr_1fr] lg:gap-12 lg:pb-24">
            <div className="hero-in flex flex-col items-start gap-6">
              <p className="tech-label flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
                <DecodeText text="Sin internet" className="text-primary" />
                <span aria-hidden="true" className="text-border-strong">/</span>
                <DecodeText text="Procesamiento local" />
                <span aria-hidden="true" className="text-border-strong">/</span>
                <DecodeText text="Tu video no sale del equipo" />
              </p>

              <h1 className="max-w-xl text-balance text-[2.6rem] font-semibold leading-[1.02] tracking-[-0.035em] text-foreground sm:text-6xl lg:text-[4.25rem]">
                <SplitWords parts={[{ text: "Controla tus dispositivos con el " }, { text: "rostro", className: "text-primary" }]} />
              </h1>

              <p className="max-w-lg text-pretty text-lg leading-relaxed text-muted-foreground">
                GestIA lee tus gestos faciales con la cámara web y los convierte en clics, desplazamiento y
                escritura en Windows. Sin manos, sin hardware extra.
              </p>

              <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                <a
                  href="#simulador"
                  data-glow
                  className="btn-tactile btn-shine inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-base font-semibold text-primary-foreground shadow-[0_0_0_1px_rgba(56,189,248,0.4),0_10px_40px_-10px_rgba(56,189,248,0.55)] hover:bg-[#5cc8fa] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <Play className="size-4.5" aria-hidden="true" />
                  Probar la demo
                </a>
                <Link
                  href="/cuenta/comprar"
                  data-glow
                  className="btn-tactile surface inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-6 py-3 text-base font-semibold text-foreground hover:border-[var(--border-strong)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <KeyRound className="size-4.5 text-primary" aria-hidden="true" />
                  Adquirir licencia
                  <ArrowRight className="btn-nudge size-4 text-muted-foreground" aria-hidden="true" />
                </Link>
              </div>

              {/* Especificaciones */}
              <dl className="grid w-full max-w-lg grid-cols-3 border-t border-border pt-5">
                {[
                  { k: "Licencia", v: download.price ? `${download.price} único` : "Por anunciar" },
                  { k: "Equipos", v: "Hasta 3 PC" },
                  { k: "Versión", v: download.version ? `v${download.version}` : "—" },
                ].map(({ k, v }) => (
                  <div key={k} className="flex flex-col gap-1 border-l border-border pl-4 first:border-l-0 first:pl-0">
                    <dt className="tech-label text-muted-foreground">{k}</dt>
                    <dd className="font-mono text-sm text-foreground"><DecodeText text={v} duration={700} /></dd>
                  </div>
                ))}
              </dl>
            </div>

            <EyeSphere className="h-[380px] sm:h-[460px] lg:h-[520px]" />
          </div>
        </section>

        {/* Consola de comandos faciales */}
        <section id="mis-gestos" className="scroll-mt-24 border-t border-border">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
            <Reveal className="mb-8 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
              <div className="flex flex-col gap-2">
                <p className="tech-label text-primary"><DecodeText text="Mapa de gestos" /></p>
                <h2 className="text-3xl font-semibold tracking-[-0.02em] text-foreground sm:text-4xl">
                  Ocho gestos, todo el escritorio
                </h2>
              </div>
              <p className="max-w-sm text-pretty text-muted-foreground">
                Elige un comando para ver el gesto que lo activa. Puedes cambiarlos en la app.
              </p>
            </Reveal>
            <GestureConsole />
          </div>
        </section>

        {/* Demo interactiva con la cámara (P3-49) */}
        <section className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6">
          <GestureDemo />
        </section>

        {/* Búsqueda de comandos */}
        <section id="busqueda" className="scroll-mt-24 border-t border-border bg-muted/40">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
            <Reveal className="mb-8 flex flex-col gap-2">
              <p className="tech-label text-primary"><DecodeText text="Búsqueda semántica" /></p>
              <h2 className="text-3xl font-semibold tracking-[-0.02em] text-foreground sm:text-4xl">Búsqueda de comandos</h2>
              <p className="max-w-2xl text-muted-foreground">
                Escribe tu intención en lenguaje natural y la búsqueda encuentra los gestos más relevantes.
              </p>
            </Reveal>
            <CommandExplorer />
          </div>
        </section>

        {/* Cómo funciona */}
        <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
          <HowItWorks />
        </section>

        {/* Descarga (P3-50) */}
        <DownloadSection download={download} />
      </main>

      <Footer />
    </div>
  )
}
