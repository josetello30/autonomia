"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"

export async function signOut() {
  const supabase = await createClient()
  await supabase?.auth.signOut()
  redirect("/")
}

/** Quita un equipo de la licencia (RLS solo deja borrar los de la propia cuenta). */
export async function removeDevice(formData: FormData) {
  const id = String(formData.get("id") ?? "")
  const supabase = await createClient()
  if (supabase && /^[0-9a-f-]{36}$/.test(id)) await supabase.from("devices").delete().eq("id", id)
  revalidatePath("/cuenta")
}

