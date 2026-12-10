import { notFound } from 'next/navigation'
import { Studio } from '@/components/studio/studio'
import { createClient } from '@/lib/supabase/server'

export default async function BrandStudioPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: brand } = await supabase.from('brands').select('*').eq('id', id).single()
  if (!brand) notFound()

  const [{ data: generations }, { data: images }] = await Promise.all([
    supabase.from('generations').select('*').eq('brand_id', id).order('created_at', { ascending: false }).limit(30),
    supabase.from('images').select('*').eq('brand_id', id),
  ])

  return <Studio brand={brand} initialGenerations={generations ?? []} initialImages={images ?? []} />
}
