"use client"

import { useActionState } from "react"
import Link from "next/link"
import { ArrowRight, KeyRound } from "lucide-react"
import { Notice, fieldClass, primaryButtonClass } from "@/components/account-shell"
import { updatePassword, type ResetState } from "./actions"

export function ResetForm() {
  const [state, action, pending] = useActionState<ResetState, FormData>(updatePassword, {})

  if (state.done) {
    return (
      <div className="flex max-w-md flex-col gap-5">
        <Notice tone="ok">Listo: ya puedes entrar con tu contraseña nueva, aquí y en la app de escritorio.</Notice>
        <Link href="/cuenta" className={`${primaryButtonClass} active:scale-[0.97]`}>
          Ir a Mi cuenta
          <ArrowRight className="size-5" aria-hidden="true" />
        </Link>
      </div>
    )
  }

  return (
    <form action={action} noValidate className="flex max-w-md flex-col gap-5">
      <label className="text-sm font-semibold">
        Contraseña nueva
        <input
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          aria-describedby="ayuda-clave"
          className={fieldClass}
        />
        <span id="ayuda-clave" className="mt-1.5 block text-xs font-normal text-muted-foreground">
          Al menos 8 caracteres, con letras y números.
        </span>
      </label>
      <label className="text-sm font-semibold">
        Repite la contraseña
        <input name="confirm" type="password" autoComplete="new-password" required className={fieldClass} />
      </label>

      {state.error && <Notice tone="error">{state.error}</Notice>}

      <button type="submit" disabled={pending} className={`${primaryButtonClass} active:scale-[0.97]`}>
        <KeyRound className="size-5" aria-hidden="true" />
        {pending ? "Un momento…" : "Guardar contraseña"}
      </button>
    </form>
  )
}
