import { ShowcaseBoard } from '@/components/showcase/showcase-board'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export default async function ShowcasePage() {
  const supabase = await createClient()
  const [{ data: brands }, { data: favorites }, { data: claims }] = await Promise.all([
    supabase.from('showcase').select('*').order('votes', { ascending: false }),
    supabase.from('images').select('id, brand_id, storage_path').eq('is_favorite', true),
    supabase.auth.getClaims(),
  ])
  const userId = (claims?.claims?.sub as string | undefined) ?? null
  const { data: myVotes } = userId
    ? await supabase.from('votes').select('brand_id').eq('user_id', userId)
    : { data: [] as { brand_id: string }[] }

  return (
    <ShowcaseBoard
      initialBrands={brands ?? []}
      favorites={favorites ?? []}
      userId={userId}
      initialMyVotes={(myVotes ?? []).map(v => v.brand_id)}
    />
  )
}
