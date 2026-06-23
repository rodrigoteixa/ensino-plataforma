// GET /api/admin/ping — minimal platform-admin-gated endpoint (AUTH-05).
// requireAdmin enforces isPlatformAdmin server-side at handler entry; a non-admin
// (or unauthenticated) caller is rejected with 403/401 before reaching the body.
import { requireAdmin } from '../../utils/requireAdmin'

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  return { ok: true, admin: true }
})
