// Spending guard for the AI endpoints: no anonymous users, a small daily quota per user
// and a global daily ceiling. Counts come from the database (service role, read-only count).
import { createClient } from 'npm:@supabase/supabase-js@2'
import { json } from './cors.ts'

const PER_USER = Number(Deno.env.get('DAILY_LIMIT_PER_USER') ?? 5)
const GLOBAL = Number(Deno.env.get('DAILY_LIMIT_GLOBAL') ?? 60)

type Claims = { sub?: string; is_anonymous?: boolean } | undefined

/** Returns a Response to send back when the caller is over the limit, or null to continue. */
export async function checkQuota(
  claims: Claims,
  table: 'generations' | 'canvas_items',
  filter?: { column: string; value: string },
): Promise<Response | null> {
  if (!claims?.sub) return json({ error: 'Unauthorized' }, 401)
  if (claims.is_anonymous) {
    return json({ error: 'La generación está cerrada para cuentas de prueba. Entrá con Google o GitHub.' }, 403)
  }

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
  const count = (userId?: string) => {
    let q = admin.from(table).select('id', { count: 'exact', head: true }).gte('created_at', since)
    if (filter) q = q.eq(filter.column, filter.value)
    if (userId) q = q.eq('user_id', userId)
    return q
  }
  const [mine, all] = await Promise.all([count(claims.sub), count()])
  if (mine.error || all.error) return json({ error: 'No se pudo verificar el cupo' }, 500)
  if ((mine.count ?? 0) >= PER_USER) {
    return json({ error: `Llegaste al límite de ${PER_USER} por día. Volvé mañana.` }, 429)
  }
  if ((all.count ?? 0) >= GLOBAL) {
    return json({ error: 'BrandForge llegó al cupo diario de generación. Volvé mañana.' }, 429)
  }
  return null
}
