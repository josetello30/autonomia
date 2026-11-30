"use client"

import { useActionState, useEffect, useRef, useState } from "react"
import { useFormStatus } from "react-dom"
import { ArrowRight, LoaderCircle, Lock, Pencil } from "lucide-react"
import { Notice, fieldClass, primaryButtonClass } from "@/components/account-shell"
import { cn } from "@/lib/utils"
import { finishPayment, startPayment, type Billing, type CheckoutSession, type PaymentState } from "./actions"

/** Clase global que define el SDK de Izipay (https://developers.izipay.pe/web-core/). */
type IzipayCheckout = {
  LoadForm: (options: { authorization: string; keyRSA: string; callbackResponse: (response: unknown) => void }) => void
  onReady?: (callback: () => void) => void
  onSessionTimeout?: (callback: () => void) => void
}
type IzipayClass = new (options: { config: Record<string, unknown> }) => IzipayCheckout

const ERRORS: Record<string, string> = {
  config: "El pago aún no está configurado en el servidor (faltan las claves de Izipay en .env.local).",
  izipay: "Izipay no aceptó la solicitud de pago. Inténtalo de nuevo en unos minutos.",
  red: "No pudimos conectar con Izipay. Revisa tu conexión e inténtalo de nuevo.",
  correo: "Tu cuenta necesita un correo de hasta 50 caracteres para pagar con Izipay.",
  datos: "Revisa los datos marcados.",
}

const DEPARTMENTS = [
  "Amazonas", "Áncash", "Apurímac", "Arequipa", "Ayacucho", "Cajamarca", "Callao", "Cusco",
  "Huancavelica", "Huánuco", "Ica", "Junín", "La Libertad", "Lambayeque", "Lima", "Loreto",
  "Madre de Dios", "Moquegua", "Pasco", "Piura", "Puno", "San Martín", "Tacna", "Tumbes", "Ucayali",
]
/** Valor sin tildes, que es lo que acepta Izipay. */
const plain = (value: string) => value.normalize("NFD").replace(/[̀-ͯ]/g, "")

export function Checkout({ price }: { price: string }) {
  const [state, action] = useActionState<PaymentState, FormData>(startPayment, null)
  if (state && "session" in state) return <PaymentForm session={state.session} />

  const error = state && "error" in state ? state : null
  const values = error?.values ?? {}
  const fields = error?.fields ?? {}

  return (
    <form action={action} noValidate className="flex flex-col gap-4">
      {error && <Notice tone="error">{ERRORS[error.error]}</Notice>}

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-1 text-sm font-semibold text-muted-foreground">Datos de facturación</legend>
        <Field label="Nombres" name="firstName" autoComplete="given-name" values={values} fields={fields} />
        <Field label="Apellidos" name="lastName" autoComplete="family-name" values={values} fields={fields} />

        <label className="text-sm font-semibold">
          Documento
          <select name="documentType" defaultValue={values.documentType ?? "DNI"} className={fieldClass}>
            <option value="DNI">DNI</option>
            <option value="CE">Carné de extranjería</option>
            <option value="PASAPORTE">Pasaporte</option>
            <option value="RUC">RUC</option>
            <option value="OTROS">Otro</option>
          </select>
        </label>
        <Field label="Número de documento" name="document" inputMode="numeric" autoComplete="off" values={values} fields={fields} />

        <Field label="Celular" name="phoneNumber" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="Ej.: 987654321" values={values} fields={fields} />
        <Field label="Dirección" name="street" autoComplete="address-line1" placeholder="Ej.: Av. Arequipa 1234" values={values} fields={fields} />
        <Field label="Ciudad o distrito" name="city" autoComplete="address-level2" placeholder="Ej.: Miraflores" values={values} fields={fields} />

        <label className="text-sm font-semibold">
          Departamento
          <select
            name="state"
            defaultValue={values.state ?? "Lima"}
            aria-invalid={fields.state ? true : undefined}
            className={fieldClass}
          >
            {DEPARTMENTS.map((name) => (
              <option key={name} value={plain(name)}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <Field label="Código postal" name="postalCode" inputMode="numeric" autoComplete="postal-code" placeholder="Ej.: 15074" values={values} fields={fields} />
      </fieldset>

      <ContinueButton price={price} />
      <p className="flex items-start gap-2 text-xs leading-5 text-muted-foreground">
        <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        Izipay pide estos datos para validar el pago. La tarjeta se escribe en el formulario seguro de Izipay: GestIA no la ve ni la guarda.
      </p>
    </form>
  )
}

function Field({
  label,
  name,
  values,
  fields,
  ...input
}: {
  label: string
  name: keyof Billing
  values: Partial<Billing>
  fields: Partial<Record<keyof Billing, string>>
} & React.InputHTMLAttributes<HTMLInputElement>) {
  const error = fields[name]
  return (
    <label className="text-sm font-semibold">
      {label}
      <input
        name={name}
        defaultValue={values[name] ?? ""}
        required
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${name}-error` : undefined}
        className={cn(fieldClass, error && "border-destructive")}
        {...input}
      />
      {error && (
        <span id={`${name}-error`} className="mt-1.5 block text-xs font-medium text-destructive">
          {error}
        </span>
      )}
    </label>
  )
}

function ContinueButton({ price }: { price: string }) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending}
      className={cn(primaryButtonClass, "w-full transition-[transform,filter] duration-150 ease-out active:scale-[0.97]")}
    >
      {pending ? (
        <>
          <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
          Preparando el pago…
        </>
      ) : (
        <>
          Continuar al pago · {price}
          <ArrowRight className="size-5" aria-hidden="true" />
        </>
      )}
    </button>
  )
}

/** Carga el SDK de Izipay y muestra el formulario embebido en #izipay-checkout. */
function PaymentForm({ session }: { session: CheckoutSession }) {
  const [status, setStatus] = useState<"loading" | "ready" | "verifying" | "timeout" | "failed">("loading")
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true

    const show = () => {
      const Izipay = (window as Window & { Izipay?: IzipayClass }).Izipay
      if (!Izipay) return setStatus("failed")
      try {
        const checkout = new Izipay({
          config: {
            transactionId: session.transactionId,
            action: "pay",
            merchantCode: session.merchantCode,
            order: {
              orderNumber: session.orderNumber,
              currency: session.currency,
              amount: session.amount,
              processType: "AT",
              merchantBuyerId: session.merchantBuyerId,
              dateTimeTransaction: session.dateTimeTransaction,
              // Solo tarjeta: con QR/Yape/Plin la respuesta del sandbox no trae firma ni
              // merchantBuyerId, así que no se puede verificar ni saber a qué cuenta dar la licencia.
              payMethod: "CARD",
              showAmount: true,
            },
            billing: session.billing,
            render: { typeForm: "embedded", container: "#izipay-checkout", showButtonProcessForm: true },
            language: { init: "ESP", showControlMultiLang: false },
            appearance: { theme: "blue", customize: { visibility: { hideResultScreen: true } } },
            ...(session.ipnUrl ? { urlIPN: session.ipnUrl } : {}),
          },
        })
        checkout.LoadForm({
          authorization: session.token,
          keyRSA: session.rsaKey,
          callbackResponse: async (response) => {
            setStatus("verifying")
            const url = await finishPayment(response as Parameters<typeof finishPayment>[0], session.orderNumber).catch(() => null)
            window.location.assign(url ?? "/cuenta/comprar/resultado?estado=invalido")
          },
        })
        // Los eventos existen recién después de LoadForm (así lo hace el ejemplo oficial).
        checkout.onReady?.(() => setStatus("ready"))
        checkout.onSessionTimeout?.(() => setStatus("timeout"))
      } catch (error) {
        console.error("Izipay:", error)
        setStatus("failed")
      }
    }

    const existing = document.getElementById("izipay-sdk") as HTMLScriptElement | null
    if (existing) {
      if ("Izipay" in window) show()
      else existing.addEventListener("load", show, { once: true })
      return
    }
    const script = document.createElement("script")
    script.id = "izipay-sdk"
    script.src = session.sdkUrl
    script.async = true
    script.onload = show
    script.onerror = () => setStatus("failed")
    document.head.append(script)
  }, [session])

  // Respaldo: si onReady no llega, no dejar el esqueleto para siempre.
  useEffect(() => {
    const fallback = window.setTimeout(() => setStatus((s) => (s === "loading" ? "ready" : s)), 8000)
    return () => window.clearTimeout(fallback)
  }, [])

  if (status === "failed" || status === "timeout") {
    return (
      <div className="flex flex-col gap-4">
        <Notice tone="error">
          {status === "timeout"
            ? "La sesión de pago venció (dura 15 minutos). No se hizo ningún cargo."
            : "No se pudo cargar el formulario de pago de Izipay."}
        </Notice>
        {/* Enlace normal: recarga la página para que el SDK arranque limpio. */}
        <a href="/cuenta/comprar" className={cn(primaryButtonClass, "transition-[transform,filter] duration-150 ease-out active:scale-[0.97]")}>
          Empezar de nuevo
        </a>
      </div>
    )
  }

  const { billing } = session
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3 rounded-xl bg-muted/60 px-4 py-3 text-sm">
        <p className="min-w-0 truncate">
          <span className="font-semibold">{billing.firstName} {billing.lastName}</span>
          <span className="text-muted-foreground"> · {billing.documentType} {billing.document}</span>
        </p>
        <a href="/cuenta/comprar" className="inline-flex shrink-0 items-center gap-1.5 font-semibold text-primary hover:underline">
          <Pencil className="size-3.5" aria-hidden="true" />
          Cambiar
        </a>
      </div>

      <div className="relative" aria-busy={status !== "ready"}>
        {status === "loading" && (
          <div className="absolute inset-0 flex flex-col gap-3" aria-hidden="true">
            <div className="h-12 animate-pulse rounded-xl bg-muted" />
            <div className="h-12 animate-pulse rounded-xl bg-muted" />
            <div className="grid grid-cols-2 gap-3">
              <div className="h-12 animate-pulse rounded-xl bg-muted" />
              <div className="h-12 animate-pulse rounded-xl bg-muted" />
            </div>
            <div className="mt-2 h-12 animate-pulse rounded-xl bg-primary/20" />
          </div>
        )}
        {status === "verifying" && (
          <div className="absolute inset-0 z-10 flex items-center justify-center gap-2 rounded-xl bg-card/85 text-sm font-semibold backdrop-blur-sm animate-in fade-in duration-200">
            <LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            Verificando el pago…
          </div>
        )}
        <p className="sr-only" role="status">
          {status === "verifying" ? "Verificando el pago…" : status === "ready" ? "Formulario de pago listo." : "Cargando el formulario de pago…"}
        </p>
        {/* El formulario toma el alto y el ancho de este contenedor. */}
        <div
          id="izipay-checkout"
          className={cn(
            "h-[620px] w-full transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-opacity",
            status === "loading" ? "translate-y-2 opacity-0" : "translate-y-0 opacity-100",
          )}
        />
      </div>
    </div>
  )
}
