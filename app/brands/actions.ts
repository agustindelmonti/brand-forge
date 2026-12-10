'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export async function createBrand(formData: FormData) {
  const supabase = await createClient()
  const name = String(formData.get('name') ?? '').trim()
  if (!name) return
  const { data, error } = await supabase
    .from('brands')
    .insert({
      name,
      pitch: String(formData.get('pitch') ?? '').trim() || null,
      style: String(formData.get('style') ?? '').trim() || null,
    })
    .select('id')
    .single()
  if (error) throw new Error(error.message)
  redirect(`/brands/${data.id}`)
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}
