import jwt from 'jsonwebtoken'
import User from '../models/User.js'

export function requireAuth(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '')
  if (!token) return res.status(401).json({ message: 'Authentication required' })

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET || 'development-secret')
    next()
  } catch {
    res.status(401).json({ message: 'Invalid or expired session' })
  }
}

export async function requireAdmin(req, res, next) {
  const user = await User.findById(req.user.id).select('role')
  if (!user || user.role !== 'admin') {
    return res.status(403).json({ message: 'Administrator access required' })
  }
  next()
}
