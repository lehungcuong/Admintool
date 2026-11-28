import mongoose from 'mongoose';

const monthSchema = new mongoose.Schema({
  month: { type: Number, required: true },
  year: { type: Number, required: true },
  amount: { type: Number, required: true },
  expectedAmount: { type: Number, required: true },
}, { _id: false });

const transferSchema = new mongoose.Schema({
  reference: String,
  amount: Number,
  paidAt: String,
  gateway: String,
}, { _id: false });

const feeSchema = new mongoose.Schema({
  feeId: { type: String, required: true },
  amount: { type: Number, required: true },
}, { _id: false });

const tuitionBatchSchema = new mongoose.Schema({
  studentId: { type: String, required: true },
  months: { type: [monthSchema], required: true },
  fees: [feeSchema],
  amount: { type: Number, required: true },
  pendingKey: String,
  transactionKey: String,
  transfer: transferSchema,
  completedAt: Date,
  reviewTransfers: [transferSchema],
  reviewFeeIds: [String],
}, { timestamps: true });

tuitionBatchSchema.index({ transactionKey: 1 }, { unique: true, sparse: true });
tuitionBatchSchema.index({ pendingKey: 1 }, { unique: true, sparse: true });

export default mongoose.model('TuitionBatch', tuitionBatchSchema);
