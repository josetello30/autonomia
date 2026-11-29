// IPN de Izipay (notificación de servidor a servidor al final del pago) → licencia de GestIA.
//
// SDK web de Izipay («nuevo botón de pagos»). Izipay envía un POST JSON a la urlIPN que la
// landing pone en la configuración del formulario. El cuerpo trae `payloadHttp` (el JSON original
// de la respuesta) y `signature` = base64(HMAC-SHA256(payloadHttp, clave Hash)). Solo se confía en
// lo que viene dentro de payloadHttp, que es lo firmado.
// Doc: https://developers.izipay.pe/web-core/notifications/
//      https://developers.izipay.pe/web-core/modalidades/firma-validation/
//
// Secretos de la función (supabase secrets set …): IZIPAY_HASH_KEY e IZIPAY_MERCHANT_CODE.
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY los inyecta Supabase en el entorno de la función:
// la service_role solo existe aquí, nunca en Next.js ni en Vercel.
//
// Se despliega con --no-verify-jwt porque Izipay no envía un JWT de Supabase; la autenticidad la
// da la firma. Si la misma notificación llega dos veces, no se crea otra compra.

import { createClient } from "@supabase/supabase-js"

const LICENSE_AMOUNT = "39.00"
const LICENSE_CURRENCY = "PEN"
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type Payload = {
  code?: string
  transactionId?: string
  response?: {
    order?: { orderNumber?: string; amount?: string; currency?: string; uniqueId?: string }[]
    merchant?: { merchantCode?: string }
    token?: { merchantBuyerId?: string }
  }
}

const encoder = new TextEncoder()

async function hmacSha256Base64(message: string, key: string) {
  const cryptoKey = await crypto.subtle.importKey("raw", encoder.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"])
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(message)))
  return btoa(String.fromCharCode(...signature))
}

/** Comparación en tiempo constante de dos cadenas. */
function sameText(a: string, b: string) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

const reply = (status: number, text: string) =>
  new Response(text, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } })

Deno.serve(async (request) => {
  if (request.method !== "POST") return reply(405, "Método no permitido")

  const hashKey = Deno.env.get("IZIPAY_HASH_KEY")
  const merchantCode = Deno.env.get("IZIPAY_MERCHANT_CODE")
  const supabaseUrl = Deno.env.get("SUPABASE_URL")
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
  if (!hashKey || !supabaseUrl || !serviceRoleKey) {
    console.error("izipay-ipn: faltan secretos (IZIPAY_HASH_KEY o variables de Supabase)")
    return reply(500, "Configuración incompleta")
  }

  let body: { payloadHttp?: unknown; signature?: unknown }
  try {
    body = await request.json()
  } catch {
    return reply(400, "Cuerpo no válido")
  }
  const payloadHttp = body?.payloadHttp
  const signature = typeof body?.signature === "string" ? body.signature : request.headers.get("signature")
  if (typeof payloadHttp !== "string" || typeof signature !== "string") return reply(400, "Faltan datos de la notificación")

  // 1. Firma: base64(HMAC-SHA256(payloadHttp, clave Hash)).
  if (!sameText(await hmacSha256Base64(payloadHttp, hashKey), signature)) {
    console.warn("izipay-ipn: firma no válida")
    return reply(401, "Firma no válida")
  }

  let payload: Payload
  try {
    payload = JSON.parse(payloadHttp)
  } catch {
    return reply(400, "payloadHttp no es JSON")
  }
  const order = payload.response?.order?.[0]
  const orderNumber = order?.orderNumber ?? "?"

  // 2. Solo pagos aprobados (code "00"). Los demás se confirman con 200 para que no se reintente.
  if (payload.code !== "00") return reply(200, `OK: pedido ${orderNumber} con código ${payload.code ?? "?"}, sin licencia`)

  // 3. Que sea de nuestro comercio y por el monto de la licencia.
  if (merchantCode && payload.response?.merchant?.merchantCode !== merchantCode) {
    return reply(200, `OK: comercio distinto, pedido ${orderNumber} ignorado`)
  }
  if (order?.amount !== LICENSE_AMOUNT || order?.currency !== LICENSE_CURRENCY) {
    console.error(`izipay-ipn: monto inesperado en ${orderNumber}`)
    return reply(200, `OK: monto inesperado, pedido ${orderNumber} ignorado`)
  }

  // La landing envía el user_id como merchantBuyerId; vuelve dentro de lo firmado.
  const userId = payload.response?.token?.merchantBuyerId
  const paymentId = payload.transactionId ?? order?.uniqueId
  if (typeof userId !== "string" || !UUID.test(userId) || !paymentId) {
    console.error(`izipay-ipn: falta merchantBuyerId o transactionId en ${orderNumber}`)
    return reply(200, `OK: pedido ${orderNumber} sin usuario, ignorado`)
  }

  // 4. Licencia (idempotente: la base ignora el payment_id repetido).
  const supabase = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data, error } = await supabase.rpc("record_izipay_purchase", { p_user_id: userId, p_payment_id: String(paymentId).slice(0, 64) })
  if (error) {
    // 500 → Izipay puede volver a intentarlo.
    console.error(`izipay-ipn: no se pudo guardar ${orderNumber}: ${error.message}`)
    return reply(500, "No se pudo registrar la compra")
  }

  console.log(`izipay-ipn: pedido ${orderNumber} → ${data}`)
  return reply(200, `OK: ${data}`)
})
