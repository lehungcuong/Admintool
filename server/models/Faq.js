import mongoose from 'mongoose';

const faqSchema = new mongoose.Schema({
  question: { type: String, required: true, maxlength: 180 },
  aliases: { type: [String], default: [] },
  answer: { type: String, required: true, maxlength: 2000 },
  published: { type: Boolean, default: false, index: true },
}, { timestamps: true });

export default mongoose.model('Faq', faqSchema);
