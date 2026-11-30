import { guard, json, requireMethod } from '../_lib/http.js'
import { clearAdminCookie } from '../_lib/admin-auth.js'

export default guard(async (req, res) => {
  requireMethod(req, 'POST')
  clearAdminCookie(res)
  json(res, 200, { ok: true })
})
