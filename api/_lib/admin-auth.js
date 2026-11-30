import crypto from 'node:crypto'
import { assertEnv } from './env.js'
import { HttpError } from './http.js'

const COOKIE = 'ja_admin'
const MAX_AGE = 60 * 60 * 12

function secret() {
  assertEnv(['ADMIN_TOKEN'])
  return process.env.ADMIN_TOKEN
}

function sign(value) {
  return crypto.createHmac('sha256', secret()).update(value).digest('base64url')
}

export function issueToken() {
  const expiresAt = Math.floor(Date.now() / 1000) + MAX_AGE
  return `${expiresAt}.${sign(String(expiresAt))}`
}

export function verifyToken(token) {
  if (!token) return false
  const [expiresAt, signature] = String(token).split('.')
  if (!expiresAt || !signature) return false
  if (Number(expiresAt) * 1000 < Date.now()) return false
  const expected = sign(expiresAt)
  if (expected.length !== signature.length) return false
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))
}

export function tokenMatches(candidate) {
  const left = Buffer.from(String(candidate ?? ''))
  const right = Buffer.from(secret())
  if (left.length !== right.length) return false
  return crypto.timingSafeEqual(left, right)
}

function readCookie(req, name) {
  const header = req.headers.cookie || ''
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=')
    if (key === name) return decodeURIComponent(rest.join('='))
  }
  return null
}

export function setAdminCookie(res) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  res.setHeader(
    'Set-Cookie',
    `${COOKIE}=${issueToken()}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${MAX_AGE}${secure}`,
  )
}

export function clearAdminCookie(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`)
}

export function requireAdmin(req) {
  if (!verifyToken(readCookie(req, COOKIE))) {
    throw new HttpError(401, 'Please sign in to the admin dashboard.')
  }
}
