import { NextResponse, type NextRequest } from "next/server"
import { createClient, safeNext } from "@/lib/supabase/server"

/**
 * «Continuar con Google»: pide a Supabase la URL de Google y redirige allí. Al volver, Google pasa
 * por /auth/callback, que canjea el código por la sesión (PKCE: el verificador queda en una cookie
 * de este mismo dominio). Requiere activar Google en Supabase → Authentication → Providers.
 */
export async function GET(request: NextRequest) {
  const next = safeNext(request.nextUrl.searchParams.get("next"))
  const supabase = await createClient()
  if (!supabase) return NextResponse.redirect(new URL("/cuenta/ingresar", request.url), 303)

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${request.nextUrl.origin}/auth/callback?next=${encodeURIComponent(next)}` },
  })
  if (error || !data.url) {
    console.error("Google OAuth:", error?.message ?? "sin URL")
    return NextResponse.redirect(new URL("/cuenta/ingresar?aviso=google", request.url), 303)
  }
  return NextResponse.redirect(data.url, 303)
}
