const mongoose = require('mongoose');

const assignmentSchema = new mongoose.Schema({
  title: { type: String, required: true },
  batchId: { type: String, required: true },
  type: { type: String, enum: ['mcq', 'practical'], required: true },
  startDate: { type: Date, required: true },
  lastDate: { type: Date, required: true },

  // MCQ full test duration in minutes
  totalDuration: { type: Number, default: 0 },
  totalMarks: { type: Number, default: 0 },

  questions: [{
    questionText: String,
    options: [String],
    correctAnswer: String,
  }],

  description: String,
  rubric: String,
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Assignment', assignmentSchema);
