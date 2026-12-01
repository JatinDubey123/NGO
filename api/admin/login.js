import { guard, json, readJson, requireMethod, rateLimit, HttpError } from '../_lib/http.js'
import { clearAdminCookie, setAdminCookie, tokenMatches } from '../_lib/admin-auth.js'

// Logout is served from this function too: /api/admin/logout rewrites here with
// ?action=logout, which keeps the deployment inside the Hobby function limit.
export default guard(async (req, res) => {
  requireMethod(req, 'POST')
  if (new URL(req.url, 'http://internal').searchParams.get('action') === 'logout') {
    clearAdminCookie(res)
    json(res, 200, { ok: true })
    return
  }
  rateLimit(req, 'admin-login', 6)
  const body = await readJson(req)
  if (!tokenMatches(body.token)) {
    throw new HttpError(401, 'That access token is not correct.')
  }
  setAdminCookie(res)
  json(res, 200, { ok: true })
})
