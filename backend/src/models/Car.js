import mongoose from 'mongoose'

const carSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  category: { type: String, required: true, enum: ['Electric', 'SUV', 'Sport', 'Compact', 'Luxury'] },
  seats: { type: Number, required: true, min: 2 },
  transmission: { type: String, required: true, enum: ['Automatic', 'Manual'] },
  pricePerDay: { type: Number, required: true, min: 0 },
  currency: { type: String, enum: ['PKR'], default: 'PKR', required: true },
  image: { type: String, required: true },
  available: { type: Boolean, default: true },
  featured: { type: Boolean, default: false },
  location: { type: String, required: true },
}, { timestamps: true })

export default mongoose.model('Car', carSchema)
