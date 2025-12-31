const mongoose = require('mongoose');

const feedbackSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  originalText: {
    type: String,
    required: [true, 'Feedback text is required'],
    trim: true,
    maxlength: [2000, 'Feedback text cannot exceed 2000 characters']
  },
  language: {
    type: String,
    enum: ['de', 'en', 'auto'],
    default: 'auto'
  },
  sentiment: {
    type: String,
    enum: ['positive', 'neutral', 'negative'],
    required: true
  },
  sentimentScore: {
    type: Number,
    min: -1,
    max: 1,
    required: true
  },
  topics: [{
    name: {
      type: String,
      required: true,
      enum: ['support', 'delivery', 'price', 'quality', 'product', 'service', 'other']
    },
    confidence: {
      type: Number,
      min: 0,
      max: 1,
      required: true
    },
    // Optional per-category sentiment label for UI coloring
    sentiment: {
      type: String,
      enum: ['positive', 'neutral', 'negative'],
      required: false
    }
  }],
  keywords: [{
    type: String,
    trim: true
  }],
  analysisMetadata: {
    aiProvider: {
      type: String,
      enum: ['openai', 'huggingface', 'local-python', 'local'],
      required: true
    },
    model: {
      type: String,
      required: true
    },
    processingTime: {
      type: Number,
      required: true
    },
    confidence: {
      type: Number,
      min: 0,
      max: 1,
      required: false,
      default: 0.6
    }
  },
  status: {
    type: String,
    enum: ['pending', 'analyzed', 'flagged', 'archived'],
    default: 'pending'
  },
  tags: [{
    type: String,
    trim: true
  }],
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'medium'
  }
}, {
  timestamps: true
});

// Indexes for better query performance
feedbackSchema.index({ user: 1, createdAt: -1 });
feedbackSchema.index({ sentiment: 1, createdAt: -1 });
feedbackSchema.index({ 'topics.name': 1, createdAt: -1 });
feedbackSchema.index({ status: 1, createdAt: -1 });

// Virtual for full name
feedbackSchema.virtual('userFullName').get(function() {
  if (this.user && this.user.firstName && this.user.lastName) {
    return `${this.user.firstName} ${this.user.lastName}`;
  }
  return 'Unknown User';
});

// Ensure virtual fields are serialized
feedbackSchema.set('toJSON', { virtuals: true });
feedbackSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Feedback', feedbackSchema);


