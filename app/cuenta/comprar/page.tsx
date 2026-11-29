import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { Check, CreditCard, FlaskConical, KeyRound } from "lucide-react"
import { AccountShell, NotConfigured } from "@/components/account-shell"
import { createClient } from "@/lib/supabase/server"
import { Checkout } from "./checkout"

export const metadata: Metadata = { title: "Adquirir licencia — GestIA", robots: { index: false } }
// Depende de la sesión de cada visita: nunca se genera como página estática.
export const dynamic = "force-dynamic"

const PRICE = "S/ 39"

const INCLUDES = [
  "Licencia de por vida para la versión actual y sus actualizaciones",
  "Hasta 3 computadoras con la misma cuenta",
  "Funciona sin internet: solo valida la licencia una vez cada 30 días",
]

export default async function ComprarPage() {
  const supabase = await createClient()
  if (!supabase) {
    return (
      <AccountShell title="Adquirir licencia">
        <NotConfigured />
      </AccountShell>
    )
  }
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims) redirect("/cuenta/ingresar?next=/cuenta/comprar")
  const { data: existing } = await supabase.from("purchases").select("id").maybeSingle()
  if (existing) redirect("/cuenta")

  return (
    <AccountShell title="Adquirir licencia" intro="Un único pago. Sin suscripciones.">
      <div className="grid items-start gap-5 md:grid-cols-[0.9fr_1.1fr]">
        {/* Resumen del pedido */}
        <section aria-labelledby="resumen" className="rounded-2xl border border-border bg-card p-6">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <KeyRound className="size-5" aria-hidden="true" />
            </span>
            <h2 id="resumen" className="text-lg font-bold leading-tight">
              Licencia GestIA
              <span className="block text-sm font-medium text-muted-foreground">Para Windows 10 y 11</span>
            </h2>
          </div>

          <ul className="mt-5 flex flex-col gap-3 text-sm">
            {INCLUDES.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>

          <dl className="mt-6 flex items-baseline justify-between border-t border-border pt-4">
            <dt className="text-sm font-semibold text-muted-foreground">Total · pago único</dt>
            <dd className="text-3xl font-extrabold tabular-nums tracking-tight">{PRICE}</dd>
          </dl>
        </section>

        {/* Pago */}
        <section aria-labelledby="pago" className="rounded-2xl border border-border bg-card p-6">
          <h2 id="pago" className="flex items-center gap-2 text-lg font-bold">
            <CreditCard className="size-5 text-primary" aria-hidden="true" />
            Pago con tarjeta
          </h2>

          <p
            role="note"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-warning/30 bg-warning/10 p-3.5 text-sm leading-6 text-foreground"
          >
            <FlaskConical className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
            <span>
              <strong>Modo de prueba: no se cobra dinero real.</strong> Usa una de las tarjetas de prueba
              que muestra el formulario de Izipay.
            </span>
          </p>

          <div className="mt-5">
            <Checkout price={PRICE} />
          </div>
        </section>
      </div>
    </AccountShell>
  )
}
