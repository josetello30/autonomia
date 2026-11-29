import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { AccountShell, NotConfigured } from "@/components/account-shell"
import { createClient } from "@/lib/supabase/server"
import { ResetForm } from "./reset-form"

export const metadata: Metadata = { title: "Nueva contraseña — GestIA", robots: { index: false } }
export const dynamic = "force-dynamic"

/** Se llega desde el enlace de «¿Olvidaste tu contraseña?» (pasa por /auth/callback). */
export default async function RestablecerPage() {
  const supabase = await createClient()
  if (!supabase) {
    return (
      <AccountShell title="Nueva contraseña">
        <NotConfigured />
      </AccountShell>
    )
  }
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims) redirect("/cuenta/ingresar?aviso=enlace")

  const email = typeof data.claims.email === "string" ? data.claims.email : ""
  return (
    <AccountShell
      title="Crea una contraseña nueva"
      intro={email ? <>Para la cuenta <strong className="text-foreground">{email}</strong>.</> : undefined}
    >
      <ResetForm />
    </AccountShell>
  )
}
