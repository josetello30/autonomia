import { NextResponse, type NextRequest } from "next/server"
import { createClient, safeNext } from "@/lib/supabase/server"

/**
 * Vuelta de Supabase Auth: enlace de confirmación (P3-62), de «¿Olvidaste tu contraseña?» y de
 * «Continuar con Google». Canjea el código por una sesión y sigue a `next`.
 */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code")
  const next = safeNext(request.nextUrl.searchParams.get("next"))
  const supabase = await createClient()
  if (code && supabase) {
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) return NextResponse.redirect(new URL(next, request.url), 303)
  }
  // Google devuelve ?error=… si la persona cancela o el proveedor no está bien configurado.
  const aviso = request.nextUrl.searchParams.has("error") && !code ? "google" : "enlace"
  return NextResponse.redirect(new URL(`/cuenta/ingresar?aviso=${aviso}`, request.url), 303)
}
