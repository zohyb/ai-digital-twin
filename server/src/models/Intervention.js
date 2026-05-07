const mongoose = require('mongoose');

const interventionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  distractionScore: Number,
  category: String,
  reasoning: String,
  interventionMessage: String,
  userResponse: { type: String, enum: ['pending', 'followed', 'ignored', 'dismissed'], default: 'pending' },
  createdAt: { type: Date, default: Date.now },
  respondedAt: { type: Date }
});

module.exports = mongoose.model('Intervention', interventionSchema);
