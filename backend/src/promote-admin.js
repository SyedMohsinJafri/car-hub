import 'dotenv/config'
import mongoose from 'mongoose'
import User from './models/User.js'

const email = process.argv[2]?.trim().toLowerCase()

if (!email) {
  console.error('Usage: npm run admin:promote -- user@example.com')
  process.exit(1)
}

try {
  const uri = process.env.MONGODB_URI || `mongodb://127.0.0.1:${process.env.DEV_MONGODB_PORT || 27018}/carhub`
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 })
  const user = await User.findOneAndUpdate({ email }, { role: 'admin' }, { new: true }).select('name email role')
  if (!user) throw new Error(`No CARHUB account found for ${email}`)
  console.log(`Administrator access enabled for ${user.name} (${user.email})`)
} catch (error) {
  console.error('Could not promote account:', error.message)
  process.exitCode = 1
} finally {
  await mongoose.disconnect()
}
