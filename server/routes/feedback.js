const express = require('express');
const { body, query, validationResult } = require('express-validator');
const { auth, adminAuth } = require('../middleware/auth');
const Feedback = require('../models/Feedback');
const aiAnalysisService = require('../services/aiAnalysis');

const router = express.Router();

// @route   POST /api/feedback
// @desc    Submit new feedback with AI analysis
// @access  Private
router.post('/', auth, async (req, res) => {
  try {
    const { originalText, language = 'auto', aiProvider = 'openai' } = req.body;
    const categories = Array.isArray(req.body.categories) && req.body.categories.length > 0
      ? req.body.categories
      : ['support', 'delivery', 'price', 'quality', 'product', 'service'];

    // Validate input
    if (!originalText || originalText.length < 10 || originalText.length > 2000) {
      return res.status(400).json({
        error: 'Feedback text must be between 10 and 2000 characters'
      });
    }

    // Analyze feedback with AI
    const analysis = await aiAnalysisService.analyzeFeedback(originalText, aiProvider, categories);

    // Create feedback document
    const feedback = new Feedback({
      user: req.user._id,
      originalText,
      language: analysis.language,
      sentiment: analysis.sentiment,
      sentimentScore: analysis.sentimentScore,
      topics: analysis.topics,
      keywords: analysis.keywords,
      analysisMetadata: analysis.analysisMetadata
    });

    await feedback.save();

    // Populate user information
    await feedback.populate('user', 'firstName lastName email');

    res.status(201).json({
      message: 'Feedback submitted and analyzed successfully',
      feedback,
      analysis: {
        sentiment: analysis.sentiment,
        sentimentScore: analysis.sentimentScore,
        topics: analysis.topics,
        keywords: analysis.keywords,
        language: analysis.language
      }
    });

  } catch (error) {
    console.error('Feedback submission error:', error);
    
    if (error.message.includes('No AI provider API key available')) {
      return res.status(500).json({ 
        error: 'AI analysis service unavailable. Please check API configuration.' 
      });
    }
    
    res.status(500).json({ 
      error: 'Server error while submitting feedback' 
    });
  }
});

// @route   GET /api/feedback
// @desc    Get feedback with filtering and pagination
// @access  Private
router.get('/', auth, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      sentiment,
      topic,
      status,
      startDate,
      endDate,
      search
    } = req.query;

    // Build filter object
    const filter = { user: req.user._id };
    
    if (sentiment) filter.sentiment = sentiment;
    if (topic) filter.topics = { $in: [topic] };
    if (status) filter.status = status;
    
    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(startDate);
      if (endDate) filter.createdAt.$lte = new Date(endDate);
    }

    // Build search query
    let searchQuery = {};
    if (search) {
      searchQuery = {
        $or: [
          { originalText: { $regex: search, $options: 'i' } },
          { keywords: { $in: [new RegExp(search, 'i')] } }
        ]
      };
    }

    // Combine filters
    const finalFilter = { ...filter, ...searchQuery };

    // Execute query with pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const [feedback, total] = await Promise.all([
      Feedback.find(finalFilter)
        .populate('user', 'firstName lastName email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Feedback.countDocuments(finalFilter)
    ]);

    const totalPages = Math.ceil(total / parseInt(limit));

    res.json({
      message: 'Feedback retrieved successfully',
      feedback,
      pagination: {
        currentPage: parseInt(page),
        totalPages,
        totalItems: total,
        itemsPerPage: parseInt(limit)
      }
    });

  } catch (error) {
    console.error('Feedback retrieval error:', error);
    res.status(500).json({ error: 'Server error while retrieving feedback' });
  }
});

// @route   GET /api/feedback/:id
// @desc    Get specific feedback by ID
// @access  Private
router.get('/:id', auth, async (req, res) => {
  try {
    const feedback = await Feedback.findOne({
      _id: req.params.id,
      user: req.user._id
    }).populate('user', 'firstName lastName email');

    if (!feedback) {
      return res.status(404).json({ error: 'Feedback not found' });
    }

    res.json({
      message: 'Feedback retrieved successfully',
      feedback
    });

  } catch (error) {
    console.error('Feedback retrieval error:', error);
    res.status(500).json({ error: 'Server error while retrieving feedback' });
  }
});

// @route   PUT /api/feedback/:id
// @desc    Update feedback (admin only)
// @access  Private (Admin)
router.put('/:id', adminAuth, async (req, res) => {
  try {
    const { status, tags, priority, notes } = req.body;

    const feedback = await Feedback.findByIdAndUpdate(
      req.params.id,
      {
        status,
        tags,
        priority,
        notes,
        updatedAt: new Date()
      },
      { new: true, runValidators: true }
    ).populate('user', 'firstName lastName email');

    if (!feedback) {
      return res.status(404).json({ error: 'Feedback not found' });
    }

    res.json({
      message: 'Feedback updated successfully',
      feedback
    });

  } catch (error) {
    console.error('Feedback update error:', error);
    res.status(500).json({ error: 'Server error while updating feedback' });
  }
});

// @route   DELETE /api/feedback/:id
// @desc    Delete feedback (admin only)
// @access  Private (Admin)
router.delete('/:id', adminAuth, async (req, res) => {
  try {
    const feedback = await Feedback.findByIdAndDelete(req.params.id);

    if (!feedback) {
      return res.status(404).json({ error: 'Feedback not found' });
    }

    res.json({
      message: 'Feedback deleted successfully'
    });

  } catch (error) {
    console.error('Feedback deletion error:', error);
    res.status(500).json({ error: 'Server error while deleting feedback' });
  }
});

// @route   POST /api/feedback/:id/reanalyze
// @desc    Reanalyze feedback with AI (admin only)
// @access  Private (Admin)
router.post('/:id/reanalyze', adminAuth, async (req, res) => {
  try {
    const { aiProvider = 'openai' } = req.body;
    const categories = Array.isArray(req.body.categories) && req.body.categories.length > 0
      ? req.body.categories
      : ['support', 'delivery', 'price', 'quality', 'product', 'service'];

    const feedback = await Feedback.findById(req.params.id);
    if (!feedback) {
      return res.status(404).json({ error: 'Feedback not found' });
    }

    // Reanalyze with AI
    const analysis = await aiAnalysisService.analyzeFeedback(feedback.originalText, aiProvider, categories);

    // Update feedback with new analysis
    feedback.sentiment = analysis.sentiment;
    feedback.sentimentScore = analysis.sentimentScore;
    feedback.topics = analysis.topics;
    feedback.keywords = analysis.keywords;
    feedback.language = analysis.language;
    feedback.analysisMetadata = analysis.analysisMetadata;
    feedback.updatedAt = new Date();

    await feedback.save();

    res.json({
      message: 'Feedback reanalyzed successfully',
      feedback,
      analysis: {
        sentiment: analysis.sentiment,
        sentimentScore: analysis.sentimentScore,
        topics: analysis.topics,
        keywords: analysis.keywords,
        language: analysis.language
      }
    });

  } catch (error) {
    console.error('Feedback reanalysis error:', error);
    res.status(500).json({ error: 'Server error while reanalyzing feedback' });
  }
});

module.exports = router;
