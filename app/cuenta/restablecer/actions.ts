"use server"

import { createClient } from "@/lib/supabase/server"

export type ResetState = { error?: string; done?: boolean }

const MIN_PASSWORD = 8

/** Guarda la contraseña nueva de la cuenta con sesión (la abrió el enlace del correo). */
export async function updatePassword(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const password = String(formData.get("password") ?? "")
  const confirm = String(formData.get("confirm") ?? "")
  if (password.length < MIN_PASSWORD || !/[a-zA-Z]/.test(password) || !/\d/.test(password))
    return { error: `La contraseña necesita al menos ${MIN_PASSWORD} caracteres, con letras y números.` }
  if (password !== confirm) return { error: "Las contraseñas no coinciden." }

  const supabase = await createClient()
  if (!supabase) return { error: "Las cuentas aún no están disponibles." }
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims) return { error: "El enlace venció. Pide uno nuevo desde «¿Olvidaste tu contraseña?»." }

  const { error } = await supabase.auth.updateUser({ password })
  if (error) {
    const text = `${error.code ?? ""} ${error.message}`.toLowerCase()
    if (text.includes("same_password") || text.includes("different from the old"))
      return { error: "La contraseña nueva tiene que ser distinta de la anterior." }
    if (text.includes("weak")) return { error: "La contraseña es muy débil. Usa letras y números." }
    return { error: "No pudimos guardar la contraseña. Inténtalo de nuevo en unos minutos." }
  }
  return { done: true }
}
