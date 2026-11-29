import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { ArrowRight, CircleAlert, CircleCheck, CircleX, LoaderCircle, RotateCcw } from "lucide-react"
import { AccountShell, NotConfigured, primaryButtonClass, secondaryButtonClass } from "@/components/account-shell"
import { isValidResult, izipayServerConfig } from "@/lib/izipay"
import { createClient } from "@/lib/supabase/server"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Resultado del pago — GestIA", robots: { index: false } }

type Params = { estado?: string; pedido?: string; firma?: string }

/**
 * Resultado del pago. finishPayment (../actions.ts) ya verificó la firma de Izipay y firmó
 * «estado» y «pedido»; aquí se comprueba esa firma. Esta página NO crea la licencia: solo mira si la IPN ya la creó.
 */
export default async function ResultadoPage({ searchParams }: { searchParams: Promise<Params> }) {
  const { estado = "", pedido = "", firma = "" } = await searchParams
  const supabase = await createClient()
  if (!supabase) {
    return (
      <AccountShell title="Resultado del pago">
        <NotConfigured />
      </AccountShell>
    )
  }
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims) redirect("/cuenta/ingresar?next=/cuenta")

  const config = izipayServerConfig()
  const trusted =
    config !== null && (estado === "aprobado" || estado === "rechazado") && isValidResult(estado, pedido, firma, config.hashKey)
  const status = trusted ? (estado as "aprobado" | "rechazado") : "invalido"

  if (status === "aprobado") {
    const { data: purchase } = await supabase.from("purchases").select("id").maybeSingle()
    return (
      <AccountShell title="Resultado del pago">
        <ResultCard
          tone="ok"
          title="Pago aprobado"
          orderId={pedido}
          body={
            purchase ? (
              "Tu licencia ya está activa. Desde «Mi cuenta» puedes descargar GestIA para Windows."
            ) : (
              <span className="inline-flex items-start gap-2">
                <LoaderCircle className="mt-1 size-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                Izipay confirmó el pago. Tu licencia se activa en unos segundos, en cuanto llegue la notificación del pago.
              </span>
            )
          }
        >
          <Link href="/cuenta" className={cn(primaryButtonClass, pressable)}>
            Ir a Mi cuenta
            <ArrowRight className="size-5" aria-hidden="true" />
          </Link>
        </ResultCard>
      </AccountShell>
    )
  }

  return (
    <AccountShell title="Resultado del pago">
      <ResultCard
        tone={status === "rechazado" ? "error" : "warn"}
        title={status === "rechazado" ? "Pago rechazado" : "No pudimos verificar el pago"}
        orderId={trusted ? pedido : ""}
        body={
          status === "rechazado"
            ? "No se hizo ningún cargo. Revisa los datos de la tarjeta o prueba con otra."
            : "La respuesta del pago no tenía una firma válida, así que no la tomamos en cuenta. Si el pago se completó, tu licencia aparecerá en «Mi cuenta»."
        }
      >
        {/* Enlace normal (no Link): recarga la página para que el SDK de Izipay arranque limpio. */}        <a href="/cuenta/comprar" className={cn(primaryButtonClass, pressable)}>
          <RotateCcw className="size-5" aria-hidden="true" />
          Reintentar el pago
        </a>
        <Link href="/cuenta" className={cn(secondaryButtonClass, pressable, "min-h-12")}>
          Volver a Mi cuenta
        </Link>
      </ResultCard>
    </AccountShell>
  )
}

const pressable = "transition-[transform,filter,background-color] duration-150 ease-out active:scale-[0.97]"

const TONES = {
  ok: { icon: CircleCheck, ring: "bg-success/12 text-success" },
  error: { icon: CircleX, ring: "bg-destructive/12 text-destructive" },
  warn: { icon: CircleAlert, ring: "bg-warning/12 text-warning" },
}

function ResultCard({
  tone,
  title,
  body,
  orderId,
  children,
}: {
  tone: keyof typeof TONES
  title: string
  body: React.ReactNode
  orderId: string
  children: React.ReactNode
}) {
  const { icon: Icon, ring } = TONES[tone]
  return (
    <section
      aria-labelledby="resultado"
      className="mx-auto max-w-lg rounded-2xl border border-border bg-card p-8 text-center animate-in fade-in slide-in-from-bottom-2 duration-300 ease-out motion-reduce:slide-in-from-bottom-0"
    >
      {/* Momento poco frecuente: la entrada del ícono puede tener algo más de carácter. */}
      <span
        className={cn(
          "mx-auto flex size-16 items-center justify-center rounded-full animate-in fade-in zoom-in-90 duration-300 [animation-delay:75ms] ease-out fill-mode-both motion-reduce:zoom-in-100",
          ring,
        )}
      >
        <Icon className="size-8" aria-hidden="true" />
      </span>
      <h2 id="resultado" role="status" className="mt-5 text-2xl font-extrabold tracking-tight">
        {title}
      </h2>
      <p className="mx-auto mt-3 max-w-sm text-pretty text-sm leading-6 text-muted-foreground">{body}</p>
      {orderId && (
        <p className="mt-4 text-xs text-muted-foreground">
          Pedido <span className="font-mono tabular-nums text-foreground">{orderId}</span>
        </p>
      )}
      <div className="mt-7 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">{children}</div>
    </section>
  )
}
