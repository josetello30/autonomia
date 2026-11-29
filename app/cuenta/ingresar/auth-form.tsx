"use client"

import { useActionState, useEffect, useState } from "react"
import { ArrowLeft, LogIn, Mail, UserPlus } from "lucide-react"
import { Notice, fieldClass, primaryButtonClass, secondaryButtonClass } from "@/components/account-shell"
import { requestPasswordReset, signIn, signUp, type AuthState } from "./actions"

type Mode = "ingresar" | "registro" | "recuperar"

const press = "transition-[transform,filter,background-color] duration-150 ease-out active:scale-[0.97]"

export function AuthForm({ next, initialMode }: { next: string; initialMode: "ingresar" | "registro" }) {
  const [mode, setMode] = useState<Mode>(initialMode)
  const [signInState, signInAction, signingIn] = useActionState<AuthState, FormData>(signIn, {})
  const [signUpState, signUpAction, signingUp] = useActionState<AuthState, FormData>(signUp, {})
  const [resetState, resetAction, resetting] = useActionState<AuthState, FormData>(requestPasswordReset, {})
  const state = { ingresar: signInState, registro: signUpState, recuperar: resetState }[mode]
  const action = { ingresar: signInAction, registro: signUpAction, recuperar: resetAction }[mode]
  const goTo = signInState.goTo ?? signUpState.goTo
  const pending = signingIn || signingUp || resetting || Boolean(goTo)

  // Navegación completa: /api/descargar responde con redirecciones (comprar o instalador) que el
  // enrutador del cliente no sigue.
  useEffect(() => {
    if (goTo) window.location.assign(goTo)
  }, [goTo])

  const tab = (value: "ingresar" | "registro", label: string) => (
    <button
      type="button"
      role="tab"
      id={`tab-${value}`}
      aria-selected={mode === value}
      aria-controls="panel-cuenta"
      onClick={() => setMode(value)}
      className={`min-h-11 flex-1 rounded-lg px-4 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-ring ${
        mode === value ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {label}
    </button>
  )

  if (mode === "recuperar") {
    return (
      <div className="max-w-md">
        <button
          type="button"
          onClick={() => setMode("ingresar")}
          className="inline-flex items-center gap-1.5 rounded-lg text-sm font-semibold text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Volver a iniciar sesión
        </button>
        <h2 className="mt-4 text-xl font-bold">¿Olvidaste tu contraseña?</h2>
        <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
          Escribe tu correo y te enviaremos un enlace para crear una contraseña nueva.
        </p>
        <form action={action} className="mt-5 flex flex-col gap-5" noValidate>
          <label className="text-sm font-semibold">
            Correo electrónico
            <input name="email" type="email" autoComplete="email" required defaultValue={state.email ?? signInState.email} className={fieldClass} />
          </label>
          {state.error && <Notice tone="error">{state.error}</Notice>}
          {state.info && <Notice tone="ok">{state.info}</Notice>}
          <button type="submit" disabled={pending} className={`${primaryButtonClass} ${press}`}>
            <Mail className="size-5" aria-hidden="true" />
            {pending ? "Un momento…" : "Enviar enlace"}
          </button>
        </form>
      </div>
    )
  }

  return (
    <div className="max-w-md">
      {/* Enlace normal (navegación completa): la ruta redirige a Google. */}
      <a href={`/auth/google?next=${encodeURIComponent(next)}`} className={`${secondaryButtonClass} ${press} min-h-12 w-full text-base`}>
        <GoogleIcon />
        Continuar con Google
      </a>

      <div className="my-6 flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        <span className="h-px flex-1 bg-border" aria-hidden="true" />
        o con tu correo
        <span className="h-px flex-1 bg-border" aria-hidden="true" />
      </div>

      <div role="tablist" aria-label="Tipo de acceso" className="flex gap-1 rounded-xl bg-secondary p-1">
        {tab("ingresar", "Iniciar sesión")}
        {tab("registro", "Crear cuenta")}
      </div>

      <form
        key={mode}
        id="panel-cuenta"
        role="tabpanel"
        aria-labelledby={`tab-${mode}`}
        action={action}
        className="mt-6 flex flex-col gap-5"
        noValidate
      >
        <input type="hidden" name="next" value={next} />
        <label className="text-sm font-semibold">
          Correo electrónico
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            defaultValue={state.email}
            className={fieldClass}
          />
        </label>
        <div className="text-sm font-semibold">
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor="clave">Contraseña</label>
            {mode === "ingresar" && (
              <button
                type="button"
                onClick={() => setMode("recuperar")}
                className="rounded text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
              >
                ¿Olvidaste tu contraseña?
              </button>
            )}
          </div>
          <input
            id="clave"
            name="password"
            type="password"
            autoComplete={mode === "ingresar" ? "current-password" : "new-password"}
            required
            minLength={mode === "registro" ? 8 : undefined}
            aria-describedby={mode === "registro" ? "ayuda-clave" : undefined}
            className={fieldClass}
          />
          {mode === "registro" && (
            <span id="ayuda-clave" className="mt-1.5 block text-xs font-normal text-muted-foreground">
              Al menos 8 caracteres, con letras y números.
            </span>
          )}
        </div>
        {mode === "registro" && (
          <label className="text-sm font-semibold">
            Repite la contraseña
            <input name="confirm" type="password" autoComplete="new-password" required className={fieldClass} />
          </label>
        )}

        {state.error && <Notice tone="error">{state.error}</Notice>}
        {state.info && <Notice tone="ok">{state.info}</Notice>}

        <button type="submit" disabled={pending} className={`${primaryButtonClass} ${press}`}>
          {mode === "ingresar" ? <LogIn className="size-5" aria-hidden="true" /> : <UserPlus className="size-5" aria-hidden="true" />}
          {pending ? "Un momento…" : mode === "ingresar" ? "Iniciar sesión" : "Crear cuenta"}
        </button>
        <p className="text-sm leading-6 text-muted-foreground">
          Usarás este mismo correo y contraseña para entrar en la app de escritorio. Si entras con Google,
          crea también una contraseña con «¿Olvidaste tu contraseña?» para usar la app.
        </p>
      </form>
    </div>
  )
}

/** Logotipo de Google (la «G» de cuatro colores que pide su guía de marca). */
function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5 shrink-0" aria-hidden="true">
      <path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.45a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.57-5.17 3.57-8.81Z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.92l-3.88-3c-1.08.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.28v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.29 14.28A7.2 7.2 0 0 1 4.91 12c0-.79.14-1.56.38-2.28v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.38l4.01-3.1Z" />
      <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l4.01 3.1C6.23 6.88 8.88 4.77 12 4.77Z" />
    </svg>
  )
}
