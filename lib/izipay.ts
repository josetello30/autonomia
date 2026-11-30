import "server-only"
import { createHmac, randomInt, timingSafeEqual } from "node:crypto"

/**
 * Pago con el SDK web de Izipay («nuevo botón de pagos», Punto Web), en modo embebido.
 * Documentación: https://developers.izipay.pe/web-core/
 *
 * Flujo:
 *   1. El servidor pide un token de sesión a /security/v1/Token/Generate (vale 15 minutos).
 *   2. El navegador carga el SDK y muestra el formulario con `new Izipay({ config })` + LoadForm.
 *   3. La respuesta del formulario trae `payloadHttp` y `signature`; el servidor la verifica con
 *      HMAC-SHA256(payloadHttp, clave Hash) en base64 (solo decide qué se muestra).
 *   4. La licencia la crea la notificación de servidor a servidor (urlIPN →
 *      supabase/functions/izipay-ipn), con la misma verificación.
 *
 * Credenciales (panel del comercio → Desarrolladores → Claves), en .env.local:
 *   IZIPAY_ENV            sandbox (por defecto) o production
 *   IZIPAY_MERCHANT_CODE  código de comercio
 *   IZIPAY_API_KEY        «Clave de API del nuevo botón de pagos» (genera el token de sesión)
 *   IZIPAY_HASH_KEY       «Clave Hash» (verifica la firma de las respuestas)
 *   IZIPAY_RSA_KEY        opcional: llave pública RSA del panel; el ejemplo oficial usa "RSA"
 *   IZIPAY_IPN_URL        opcional: URL pública de la Edge Function izipay-ipn
 */

const ENDPOINTS = {
  sandbox: {
    api: "https://sandbox-api-pw.izipay.pe",
    sdk: "https://sandbox-checkout.izipay.pe/payments/v1/js/index.js",
  },
  production: {
    api: "https://api-pw.izipay.pe",
    sdk: "https://checkout.izipay.pe/payments/v1/js/index.js",
  },
} as const

/** Licencia de GestIA: S/ 39,00 (la API pide el monto como texto con 2 decimales). */
export const LICENSE_AMOUNT = "39.00"
export const LICENSE_CURRENCY = "PEN"

export function izipayServerConfig() {
  const merchantCode = process.env.IZIPAY_MERCHANT_CODE
  const apiKey = process.env.IZIPAY_API_KEY
  const hashKey = process.env.IZIPAY_HASH_KEY
  if (!merchantCode || !apiKey || !hashKey) return null

  const env = process.env.IZIPAY_ENV === "production" ? "production" : "sandbox"
  const ipnUrl = process.env.IZIPAY_IPN_URL
  return {
    env,
    merchantCode,
    apiKey,
    hashKey,
    rsaKey: process.env.IZIPAY_RSA_KEY || "RSA",
    ipnUrl: ipnUrl?.startsWith("https://") ? ipnUrl : undefined,
    ...ENDPOINTS[env],
  }
}

/** Identificadores de la transacción con los formatos que pide Izipay. */
export function newTransaction() {
  const now = Date.now()
  return {
    // Solo letras y números, 5–40 caracteres.
    transactionId: `${now}${randomInt(100000, 1000000)}`,
    // 5–15 caracteres; se ve en el panel del comercio y en el formulario.
    orderNumber: `G${now.toString(36).toUpperCase()}${randomInt(36 ** 3, 36 ** 4).toString(36).toUpperCase()}`,
    // 16 dígitos (milisegundos × 1000), como en el ejemplo oficial.
    dateTimeTransaction: `${now}000`,
  }
}

type TokenResult = { ok: true; token: string } | { ok: false; error: "config" | "izipay" | "red" }

/** POST /security/v1/Token/Generate: token de sesión de un solo uso para cargar el formulario. */
export async function createSessionToken({ transactionId, orderNumber }: { transactionId: string; orderNumber: string }): Promise<TokenResult> {
  const config = izipayServerConfig()
  if (!config) return { ok: false, error: "config" }

  try {
    const response = await fetch(`${config.api}/security/v1/Token/Generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", transactionId },
      body: JSON.stringify({
        requestSource: "ECOMMERCE",
        merchantCode: config.merchantCode,
        orderNumber,
        publicKey: config.apiKey,
        amount: LICENSE_AMOUNT,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    })
    const data = (await response.json().catch(() => null)) as { code?: string; message?: string; response?: { token?: string } } | null
    if (data?.code === "00" && data.response?.token) return { ok: true, token: data.response.token }
    console.error("Izipay Token/Generate rechazado:", data?.code ?? response.status, data?.message ?? "")
    return { ok: false, error: "izipay" }
  } catch (error) {
    const cause = error instanceof Error && error.cause instanceof Error ? ` (${error.cause.message})` : ""
    console.error("Izipay Token/Generate falló:", error instanceof Error ? `${error.message}${cause}` : error)
    return { ok: false, error: "red" }
  }
}

/** signature = base64(HMAC-SHA256(payloadHttp, clave Hash)). Comparación en tiempo constante. */
export function isValidSignature(payloadHttp: string, signature: string, hashKey: string) {
  const expected = createHmac("sha256", hashKey).update(payloadHttp, "utf8").digest()
  const received = /^[A-Za-z0-9+/]+={0,2}$/.test(signature) ? Buffer.from(signature, "base64") : Buffer.alloc(0)
  return received.length === expected.length && timingSafeEqual(received, expected)
}

/** Lo que interesa de payloadHttp (el JSON firmado de la respuesta o de la notificación). */
export type IzipayPayload = {
  code?: string
  transactionId?: string
  response?: {
    order?: { orderNumber?: string; amount?: string; currency?: string; uniqueId?: string }[]
    merchant?: { merchantCode?: string }
    token?: { merchantBuyerId?: string }
  }
}

/**
 * Firma corta del resultado que se pasa a /cuenta/comprar/resultado, para que nadie pueda
 * escribir «?estado=aprobado» a mano. Solo afecta a lo que se muestra: la licencia la da la IPN.
 */
export function signResult(estado: string, pedido: string, key: string) {
  return createHmac("sha256", key).update(`resultado:${estado}:${pedido}`).digest("hex").slice(0, 32)
}

export function isValidResult(estado: string, pedido: string, firma: string, key: string) {
  const expected = Buffer.from(signResult(estado, pedido, key))
  const received = Buffer.from(firma)
  return received.length === expected.length && timingSafeEqual(received, expected)
}
