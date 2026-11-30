import { guard, json, readJson, requireMethod, rateLimit, HttpError } from '../_lib/http.js'
import { setAdminCookie, tokenMatches } from '../_lib/admin-auth.js'

export default guard(async (req, res) => {
  requireMethod(req, 'POST')
  rateLimit(req, 'admin-login', 6)
  const body = await readJson(req)
  if (!tokenMatches(body.token)) {
    throw new HttpError(401, 'That access token is not correct.')
  }
  setAdminCookie(res)
  json(res, 200, { ok: true })
})
