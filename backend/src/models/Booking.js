import mongoose from 'mongoose'

const bookingSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  car: { type: mongoose.Schema.Types.ObjectId, ref: 'Car', required: true },
  pickupLocation: { type: String, required: true },
  pickupDate: { type: Date, required: true },
  dropoffDate: { type: Date, required: true },
  totalPrice: { type: Number, required: true, min: 0 },
  basePrice: { type: Number, required: true, min: 0 },
  taxes: { type: Number, required: true, min: 0 },
  serviceFee: { type: Number, required: true, min: 0 },
  currency: { type: String, enum: ['PKR'], default: 'PKR', required: true },
  status: { type: String, enum: ['pending', 'confirmed', 'completed', 'cancelled'], default: 'confirmed' },
}, { timestamps: true })

export default mongoose.model('Booking', bookingSchema)
