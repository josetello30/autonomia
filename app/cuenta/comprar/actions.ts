"use server"

import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import {
  LICENSE_AMOUNT,
  LICENSE_CURRENCY,
  createSessionToken,
  isValidSignature,
  izipayServerConfig,
  newTransaction,
  signResult,
  type IzipayPayload,
} from "@/lib/izipay"

/** Datos de facturación que el SDK de Izipay exige (billing). */
export type Billing = {
  firstName: string
  lastName: string
  documentType: "DNI" | "CE" | "PASAPORTE" | "RUC" | "OTROS"
  document: string
  phoneNumber: string
  street: string
  city: string
  state: string
  postalCode: string
}

/** Todo lo que el navegador necesita para mostrar el formulario. Nada de esto es secreto. */
export type CheckoutSession = {
  token: string
  rsaKey: string
  sdkUrl: string
  ipnUrl?: string
  merchantCode: string
  transactionId: string
  orderNumber: string
  dateTimeTransaction: string
  merchantBuyerId: string
  amount: string
  currency: string
  billing: Billing & { email: string; country: "PE" }
}

export type PaymentState =
  | { session: CheckoutSession }
  | { error: "config" | "izipay" | "red" | "correo" | "datos"; fields?: Partial<Record<keyof Billing, string>>; values?: Partial<Billing> }
  | null

const DOCUMENT_TYPES = ["DNI", "CE", "PASAPORTE", "RUC", "OTROS"] as const
const NAME = /^[a-zA-ZñÑáéíóúÁÉÍÓÚüÜ\s]{2,50}$/
const STREET = /^[a-zA-ZÀ-ſñÑ\-/.'´`0-9 ]{5,40}$/u
const PLACE = /^[A-Za-z\s]{3,25}$/
const DOCUMENT: Record<Billing["documentType"], RegExp> = {
  DNI: /^\d{8}$/,
  CE: /^[A-Za-z0-9]{9,12}$/,
  PASAPORTE: /^[A-Za-z0-9]{8,12}$/,
  RUC: /^\d{11}$/,
  OTROS: /^[A-Za-z0-9]{8,12}$/,
}

/** Izipay no acepta tildes en ciudad ni departamento: «Junín» → «Junin». */
const plain = (value: string) => value.normalize("NFD").replace(/[̀-ͯ]/g, "")
const text = (form: FormData, name: string) => String(form.get(name) ?? "").replace(/\s+/g, " ").trim()

function readBilling(form: FormData) {
  const documentType = text(form, "documentType") as Billing["documentType"]
  const values: Billing = {
    firstName: text(form, "firstName"),
    lastName: text(form, "lastName"),
    documentType: DOCUMENT_TYPES.includes(documentType) ? documentType : "DNI",
    document: text(form, "document").replace(/\s/g, "").toUpperCase(),
    phoneNumber: text(form, "phoneNumber").replace(/[\s-]/g, "").replace(/^\+?51(?=\d{9}$)/, ""),
    street: text(form, "street"),
    city: plain(text(form, "city")),
    state: plain(text(form, "state")),
    postalCode: text(form, "postalCode"),
  }

  const fields: Partial<Record<keyof Billing, string>> = {}
  if (!NAME.test(values.firstName)) fields.firstName = "Escribe tus nombres (solo letras)."
  if (!NAME.test(values.lastName)) fields.lastName = "Escribe tus apellidos (solo letras)."
  if (!DOCUMENT[values.documentType].test(values.document)) {
    fields.document = { DNI: "El DNI tiene 8 dígitos.", RUC: "El RUC tiene 11 dígitos." }[values.documentType as "DNI" | "RUC"] ?? "Revisa el número de documento."
  }
  if (!/^\d{9}$/.test(values.phoneNumber)) fields.phoneNumber = "Escribe un celular de 9 dígitos."
  if (!STREET.test(values.street)) fields.street = "Escribe la dirección (5 a 40 caracteres, sin símbolos raros)."
  if (!PLACE.test(values.city)) fields.city = "Escribe la ciudad o el distrito."
  if (!PLACE.test(values.state)) fields.state = "Elige el departamento."
  if (!/^\d{5}$/.test(values.postalCode)) fields.postalCode = "El código postal tiene 5 dígitos."

  return { values, fields }
}

/** Sesión obligatoria y sin licencia previa. Devuelve el usuario con sesión. */
async function requireBuyer() {
  const supabase = await createClient()
  if (!supabase) redirect("/cuenta")
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims) redirect("/cuenta/ingresar?next=/cuenta/comprar")
  const { data: existing } = await supabase.from("purchases").select("id").maybeSingle()
  if (existing) redirect("/cuenta")
  return { userId: data.claims.sub, email: typeof data.claims.email === "string" ? data.claims.email : "" }
}

/**
 * Paso 1: valida la facturación y pide el token de sesión a Izipay. El user_id viaja como
 * merchantBuyerId: vuelve dentro de la respuesta firmada y así la IPN sabe a qué cuenta dar la
 * licencia. No crea la licencia.
 */
export async function startPayment(_previous: PaymentState, form: FormData): Promise<PaymentState> {
  const { userId, email } = await requireBuyer()
  if (!email || email.length > 50) return { error: "correo" }

  const { values, fields } = readBilling(form)
  if (Object.keys(fields).length > 0) return { error: "datos", fields, values }

  const config = izipayServerConfig()
  if (!config) return { error: "config", values }

  const transaction = newTransaction()
  const result = await createSessionToken(transaction)
  if (!result.ok) return { error: result.error, values }

  return {
    session: {
      token: result.token,
      rsaKey: config.rsaKey,
      sdkUrl: config.sdk,
      ipnUrl: config.ipnUrl,
      merchantCode: config.merchantCode,
      ...transaction,
      merchantBuyerId: userId,
      amount: LICENSE_AMOUNT,
      currency: LICENSE_CURRENCY,
      billing: { ...values, email, country: "PE" },
    },
  }
}

// La firma y el payload pueden venir arriba o dentro de `response` (así llegan, por ejemplo, en
// un rechazo del sandbox).
type FormResponse = {
  code?: unknown
  payloadHttp?: unknown
  signature?: unknown
  response?: { payloadHttp?: unknown; signature?: unknown }
}

/**
 * Paso 2: el formulario terminó. Verifica la firma en el servidor, reenvía un pago aprobado a la
 * Edge Function (que es la única que crea la licencia) y devuelve la URL de resultado (firmada).
 */
export async function finishPayment(answer: FormResponse, orderNumber: string): Promise<string> {
  const { userId } = await requireBuyer()
  const config = izipayServerConfig()
  const pedido = /^[A-Za-z0-9]{5,15}$/.test(orderNumber) ? orderNumber : ""

  const go = (estado: "aprobado" | "rechazado" | "invalido") => {
    const params = new URLSearchParams({ estado })
    if (pedido) params.set("pedido", pedido)
    if (config && estado !== "invalido") params.set("firma", signResult(estado, pedido, config.hashKey))
    return `/cuenta/comprar/resultado?${params}`
  }

  // Sin código "00" no hay pago: nada que verificar (los errores 021 y COMMUNICATION_ERROR ni
  // siquiera traen firma, según la documentación).
  if (answer?.code !== "00") return go("rechazado")
  if (!config) return go("invalido")

  const payloadHttp = typeof answer.payloadHttp === "string" ? answer.payloadHttp : answer.response?.payloadHttp
  const signature = typeof answer.signature === "string" ? answer.signature : answer.response?.signature
  if (typeof payloadHttp !== "string" || typeof signature !== "string" || !isValidSignature(payloadHttp, signature, config.hashKey)) {
    return go("invalido")
  }

  let payload: IzipayPayload
  try {
    payload = JSON.parse(payloadHttp)
  } catch {
    return go("invalido")
  }
  const order = payload.response?.order?.[0]
  const matches =
    payload.code === "00" &&
    payload.response?.merchant?.merchantCode === config.merchantCode &&
    payload.response?.token?.merchantBuyerId === userId &&
    order?.orderNumber === pedido &&
    order?.amount === LICENSE_AMOUNT &&
    order?.currency === LICENSE_CURRENCY
  if (!matches) return go("invalido")

  await forwardToIpn(config.ipnUrl, payloadHttp, signature)
  return go("aprobado")
}

/**
 * Reenvía la respuesta firmada a la Edge Function izipay-ipn, que vuelve a verificar la firma y
 * crea la licencia (idempotente). Hace falta porque el sandbox de Izipay no siempre envía la IPN;
 * si la IPN real llega después, no crea otra compra. Next.js no tiene la service_role: solo pasa
 * los datos firmados por Izipay, que no se pueden alterar sin la clave Hash.
 */
async function forwardToIpn(ipnUrl: string | undefined, payloadHttp: string, signature: string) {
  if (!ipnUrl) return
  try {
    const response = await fetch(ipnUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ payloadHttp, signature }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    })
    if (!response.ok) console.error("izipay-ipn (reenvío) respondió", response.status, await response.text().catch(() => ""))
  } catch (error) {
    // La página de resultado avisa que la licencia está pendiente; la IPN de Izipay puede crearla.
    console.error("izipay-ipn (reenvío) falló:", error instanceof Error ? error.message : error)
  }
}
