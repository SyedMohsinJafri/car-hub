import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mkdir } from 'node:fs/promises'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import User from './models/User.js'
import Car from './models/Car.js'
import Booking from './models/Booking.js'
import { requireAdmin, requireAuth } from './middleware/auth.js'
import { cars } from './seed.js'

const app = express()
const port = Number(process.env.PORT || 4000)
const jwtSecret = process.env.JWT_SECRET || 'development-secret'
const usdToPkrRate = Number(process.env.USD_TO_PKR_RATE || 276.32362)
const production = process.env.NODE_ENV === 'production'
const taxRate = Number(process.env.TAX_RATE || 0.08)
const serviceFeePkr = Number(process.env.SERVICE_FEE_PKR || 1500)

if (production && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
  throw new Error('Production requires a JWT_SECRET of at least 32 characters')
}

if (!Number.isFinite(usdToPkrRate) || usdToPkrRate <= 0) {
  throw new Error('USD_TO_PKR_RATE must be a positive number')
}
if (!Number.isFinite(taxRate) || taxRate < 0 || !Number.isFinite(serviceFeePkr) || serviceFeePkr < 0) {
  throw new Error('TAX_RATE and SERVICE_FEE_PKR must be non-negative numbers')
}

const calculateQuote = (car, start, end) => {
  const days = Math.ceil((end - start) / 86400000)
  const basePrice = days * car.pricePerDay
  const taxes = Math.round(basePrice * taxRate)
  return {
    days,
    basePrice,
    taxes,
    serviceFee: serviceFeePkr,
    totalPrice: basePrice + taxes + serviceFeePkr,
    currency: 'PKR',
  }
}

app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173' }))
app.use(express.json({ limit: '2mb' }))

app.get('/api/health', (_req, res) => res.json({ status: 'ok', service: 'CARHUB API' }))

app.get('/api/cars', async (req, res) => {
  const { category, location, search, pickupDate, dropoffDate } = req.query
  const filter = { available: true }
  if (category && category !== 'All') filter.category = category
  if (location) filter.location = new RegExp(String(location), 'i')
  if (search) filter.name = new RegExp(String(search), 'i')
  if (pickupDate || dropoffDate) {
    const start = new Date(String(pickupDate))
    const end = new Date(String(dropoffDate))
    if (!pickupDate || !dropoffDate || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start >= end) {
      return res.status(400).json({ message: 'Valid pick-up and drop-off dates are required' })
    }
    const reservedCarIds = await Booking.distinct('car', {
      status: { $in: ['pending', 'confirmed'] },
      pickupDate: { $lt: end },
      dropoffDate: { $gt: start },
    })
    filter._id = { $nin: reservedCarIds }
  }
  res.json(await Car.find(filter).sort({ featured: -1, createdAt: -1 }))
})

app.get('/api/cars/:id', async (req, res) => {
  const car = await Car.findById(req.params.id)
  if (!car) return res.status(404).json({ message: 'Car not found' })
  res.json(car)
})

app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password } = req.body
    if (typeof name !== 'string' || !name.trim() || typeof email !== 'string' || !email.trim() || typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ message: 'Enter a name and a password of at least 6 characters' })
    }
    const normalizedEmail = email.trim().toLowerCase()
    if (await User.findOne({ email: normalizedEmail })) return res.status(409).json({ message: 'An account with this email already exists' })
    const user = await User.create({ name: name.trim(), email: normalizedEmail, passwordHash: await bcrypt.hash(password, 12) })
    const token = jwt.sign({ id: user.id, role: user.role }, jwtSecret, { expiresIn: '7d' })
    res.status(201).json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } })
  } catch (error) {
    if (error?.code === 11000) return res.status(409).json({ message: 'An account with this email already exists' })
    throw error
  }
})

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body
  const user = await User.findOne({ email: typeof email === 'string' ? email.trim().toLowerCase() : '' })
  if (!user || typeof password !== 'string' || !(await bcrypt.compare(password, user.passwordHash))) return res.status(401).json({ message: 'Invalid email or password' })
  const token = jwt.sign({ id: user.id, role: user.role }, jwtSecret, { expiresIn: '7d' })
  res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } })
})

app.get('/api/auth/me', requireAuth, async (req, res) => {
  const user = await User.findById(req.user.id).select('name email role')
  if (!user) return res.status(401).json({ message: 'Account no longer exists' })
  res.json({ id: user.id, name: user.name, email: user.email, role: user.role })
})

app.get('/api/bookings/quote', async (req, res) => {
  const car = await Car.findById(req.query.carId)
  if (!car || !car.available) return res.status(404).json({ message: 'Car is unavailable' })
  const start = new Date(String(req.query.pickupDate))
  const end = new Date(String(req.query.dropoffDate))
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start >= end) {
    return res.status(400).json({ message: 'Valid pick-up and drop-off dates are required' })
  }
  const existingBooking = await Booking.exists({
    car: car.id,
    status: { $in: ['pending', 'confirmed'] },
    pickupDate: { $lt: end },
    dropoffDate: { $gt: start },
  })
  if (existingBooking) return res.status(409).json({ message: 'This car is already booked for those dates' })
  res.json(calculateQuote(car, start, end))
})

app.post('/api/bookings', requireAuth, async (req, res) => {
  const { carId, pickupLocation, pickupDate, dropoffDate } = req.body
  if (typeof pickupLocation !== 'string' || !pickupLocation.trim()) {
    return res.status(400).json({ message: 'A pick-up location is required' })
  }
  const car = await Car.findById(carId)
  if (!car || !car.available) return res.status(404).json({ message: 'Car is unavailable' })
  const start = new Date(pickupDate)
  const end = new Date(dropoffDate)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start >= end) {
    return res.status(400).json({ message: 'Drop-off must be after pick-up' })
  }
  const existingBooking = await Booking.exists({
    car: car.id,
    status: { $in: ['pending', 'confirmed'] },
    pickupDate: { $lt: end },
    dropoffDate: { $gt: start },
  })
  if (existingBooking) return res.status(409).json({ message: 'This car is already booked for those dates' })

  const quote = calculateQuote(car, start, end)
  const booking = await Booking.create({
    user: req.user.id,
    car: car.id,
    pickupLocation: pickupLocation.trim(),
    pickupDate: start,
    dropoffDate: end,
    ...quote,
    status: 'confirmed',
  })
  res.status(201).json(await booking.populate('car'))
})

app.get('/api/bookings/me', requireAuth, async (req, res) => {
  res.json(await Booking.find({ user: req.user.id }).populate('car').sort({ createdAt: -1 }))
})

app.patch('/api/bookings/:id/cancel', requireAuth, async (req, res) => {
  const booking = await Booking.findOne({ _id: req.params.id, user: req.user.id })
  if (!booking) return res.status(404).json({ message: 'Booking not found' })
  if (booking.status !== 'confirmed' || booking.pickupDate.getTime() - Date.now() < 86400000) {
    return res.status(409).json({ message: 'This booking can no longer be cancelled online' })
  }
  booking.status = 'cancelled'
  await booking.save()
  res.json(booking)
})

app.get('/api/admin/summary', requireAuth, requireAdmin, async (_req, res) => {
  const [carsCount, customersCount, bookingsCount, revenue] = await Promise.all([
    Car.countDocuments({ available: true }),
    User.countDocuments({ role: 'customer' }),
    Booking.countDocuments(),
    Booking.aggregate([
      { $match: { status: { $in: ['confirmed', 'completed'] } } },
      { $group: { _id: null, total: { $sum: '$totalPrice' } } },
    ]),
  ])
  res.json({ cars: carsCount, customers: customersCount, bookings: bookingsCount, revenue: revenue[0]?.total || 0, currency: 'PKR' })
})

app.get('/api/admin/cars', requireAuth, requireAdmin, async (_req, res) => {
  res.json(await Car.find().sort({ createdAt: -1 }))
})

app.post('/api/admin/cars', requireAuth, requireAdmin, async (req, res) => {
  const car = await Car.create({ ...req.body, currency: 'PKR' })
  res.status(201).json(car)
})

app.patch('/api/admin/cars/:id', requireAuth, requireAdmin, async (req, res) => {
  const allowedFields = ['name', 'category', 'seats', 'transmission', 'pricePerDay', 'image', 'available', 'featured', 'location']
  const updates = Object.fromEntries(Object.entries(req.body).filter(([key]) => allowedFields.includes(key)))
  const car = await Car.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true })
  if (!car) return res.status(404).json({ message: 'Car not found' })
  res.json(car)
})

app.delete('/api/admin/cars/:id', requireAuth, requireAdmin, async (req, res) => {
  const car = await Car.findByIdAndUpdate(req.params.id, { available: false }, { new: true })
  if (!car) return res.status(404).json({ message: 'Car not found' })
  res.json({ message: 'Vehicle removed from the active fleet', car })
})

app.get('/api/admin/bookings', requireAuth, requireAdmin, async (_req, res) => {
  res.json(await Booking.find().populate('user', 'name email').populate('car').sort({ createdAt: -1 }))
})

app.patch('/api/admin/bookings/:id', requireAuth, requireAdmin, async (req, res) => {
  const statuses = ['confirmed', 'completed', 'cancelled']
  if (!statuses.includes(req.body.status)) return res.status(400).json({ message: 'Invalid booking status' })
  const booking = await Booking.findById(req.params.id)
  if (!booking) return res.status(404).json({ message: 'Booking not found' })
  if (req.body.status === 'confirmed') {
    const conflictingBooking = await Booking.exists({
      _id: { $ne: booking._id },
      car: booking.car,
      status: { $in: ['pending', 'confirmed'] },
      pickupDate: { $lt: booking.dropoffDate },
      dropoffDate: { $gt: booking.pickupDate },
    })
    if (conflictingBooking) return res.status(409).json({ message: 'Another active booking overlaps these dates' })
  }
  booking.status = req.body.status
  await booking.save()
  await booking.populate('user', 'name email')
  await booking.populate('car')
  res.json(booking)
})

app.use((error, _req, res, _next) => {
  console.error('CARHUB API request failed:', error)
  if (res.headersSent) return
  const isInvalidInput = ['ValidationError', 'CastError'].includes(error.name)
  const status = error.status || (isInvalidInput ? 400 : 500)
  res.status(status).json({ message: status >= 500 ? 'An unexpected server error occurred' : error.message })
})

async function start() {
  let memoryServer

  if (process.env.MONGODB_URI) {
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 })
  } else if (production) {
    throw new Error('MONGODB_URI must be configured in production')
  } else {
    const dataPath = resolve(dirname(fileURLToPath(import.meta.url)), '..', '.data', 'mongodb')
    const localMongoPort = Number(process.env.DEV_MONGODB_PORT || 27018)
    if (!Number.isInteger(localMongoPort) || localMongoPort < 1024 || localMongoPort > 65535) {
      throw new Error('DEV_MONGODB_PORT must be a valid TCP port')
    }
    await mkdir(dataPath, { recursive: true })
    memoryServer = await MongoMemoryServer.create({ instance: { dbPath: dataPath, port: localMongoPort } })
    await mongoose.connect(memoryServer.getUri('carhub'))
    console.log(`Using persistent local MongoDB data at ${dataPath}`)
  }

  await Car.collection.updateMany(
    { currency: { $ne: 'PKR' } },
    [{ $set: { pricePerDay: { $round: [{ $multiply: ['$pricePerDay', usdToPkrRate] }, 0] }, currency: 'PKR' } }],
  )
  await Booking.collection.updateMany(
    { currency: { $ne: 'PKR' } },
    [{ $set: { totalPrice: { $round: [{ $multiply: ['$totalPrice', usdToPkrRate] }, 0] }, currency: 'PKR' } }],
  )
  await Booking.collection.updateMany(
    { $or: [{ basePrice: { $exists: false } }, { taxes: { $exists: false } }, { serviceFee: { $exists: false } }] },
    [{ $set: {
      basePrice: { $ifNull: ['$basePrice', '$totalPrice'] },
      taxes: { $ifNull: ['$taxes', 0] },
      serviceFee: { $ifNull: ['$serviceFee', 0] },
    } }],
  )
  if (await Car.countDocuments() === 0) {
    await Car.insertMany(cars.map(({ priceUsdPerDay, ...car }) => ({
      ...car,
      pricePerDay: Math.round(priceUsdPerDay * usdToPkrRate),
      currency: 'PKR',
    })))
  }
  app.listen(port, () => console.log(`CARHUB API listening on http://localhost:${port}`))

  const shutdown = async () => {
    await mongoose.disconnect()
    if (memoryServer) await memoryServer.stop()
    process.exit(0)
  }
  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
}

start().catch((error) => {
  console.error('CARHUB API failed to start:', error.message)
  process.exit(1)
})
