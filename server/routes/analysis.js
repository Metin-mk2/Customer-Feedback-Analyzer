const express = require('express');
const {auth} = require('../middleware/auth');
const aiAnalysisService = require('../services/aiAnalysis');

const router = express.Router();

// @route   POST /api/analysis/analyze
// @desc    Analyze single text with AI
// @access  Private
router.post('/analyze', auth, async (req, res) => {
  try {
    const { text, language = 'auto', aiProvider = 'huggingface' } = req.body;
    const categories = Array.isArray(req.body.categories) && req.body.categories.length > 0
      ? req.body.categories
      : ['support', 'delivery', 'price', 'quality', 'product', 'service'];

    // Validate input
    if (!text || text.length < 10 || text.length > 2000) {
      return res.status(400).json({
        error: 'Text must be between 10 and 2000 characters'
      });
    }

    // Analyze text with AI (pass categories to local Python API when available)
    const analysis = await aiAnalysisService.analyzeFeedback(text, aiProvider, categories);

    res.json({
      message: 'Text analyzed successfully',
      analysis: {
        text,
        sentiment: analysis.sentiment,
        sentimentScore: analysis.sentimentScore,
        topics: analysis.topics,
        keywords: analysis.keywords,
        language: analysis.language,
        metadata: analysis.analysisMetadata
      }
    });

  } catch (error) {
    console.error('Text analysis error:', error);
    res.status(500).json({ 
      error: 'Server error while analyzing text' 
    });
  }
});

// @route   POST /api/analysis/batch
// @desc    Analyze multiple texts in batch
// @access  Private
router.post('/batch', auth, async (req, res) => {
  try {
    const { texts, aiProvider = 'openai' } = req.body;
    const categories = Array.isArray(req.body.categories) && req.body.categories.length > 0
      ? req.body.categories
      : ['support', 'delivery', 'price', 'quality', 'product', 'service'];

    // Validate input
    if (!texts || !Array.isArray(texts) || texts.length < 1 || texts.length > 10) {
      return res.status(400).json({
        error: 'Texts must be an array with 1-10 items'
      });
    }

    // Analyze each text
    const results = [];
    const batchErrors = [];

    for (let i = 0; i < texts.length; i++) {
      try {
        const textItem = texts[i];
        const analysis = await aiAnalysisService.analyzeFeedback(textItem.text, aiProvider, categories);
        
        results.push({
          id: textItem.id || `item_${i}`,
          text: textItem.text,
          analysis: {
            sentiment: analysis.sentiment,
            sentimentScore: analysis.sentimentScore,
            topics: analysis.topics,
            keywords: analysis.keywords,
            language: analysis.language,
            metadata: analysis.analysisMetadata
          }
        });
      } catch (error) {
        batchErrors.push({
          id: texts[i].id || `item_${i}`,
          text: texts[i].text,
          error: error.message
        });
      }
    }

    res.json({
      message: `Batch analysis completed. ${results.length} successful, ${batchErrors.length} failed.`,
      results,
      errors: batchErrors,
      summary: {
        total: texts.length,
        successful: results.length,
        failed: batchErrors.length
      }
    });

  } catch (error) {
    console.error('Batch analysis error:', error);
    res.status(500).json({ 
      error: 'Server error while processing batch analysis' 
    });
  }
});

// @route   GET /api/analysis/providers
// @desc    Get available AI providers and their status
// @access  Private
router.get('/providers', auth, async (req, res) => {
  try {
    const providers = {
      openai: {
        available: !!process.env.OPENAI_API_KEY,
        name: 'OpenAI GPT',
        models: ['gpt-3.5-turbo', 'gpt-4'],
        features: ['sentiment-analysis', 'topic-detection', 'keyword-extraction', 'language-detection'],
        pricing: 'Pay-per-token',
        responseTime: 'Fast',
        accuracy: 'High'
      },
      huggingface: {
        available: !!process.env.HUGGINGFACE_API_KEY,
        name: 'HuggingFace Models',
        models: ['cardiffnlp/twitter-roberta-base-sentiment-latest', 'facebook/bart-large-mnli'],
        features: ['sentiment-analysis', 'topic-detection', 'zero-shot-classification'],
        pricing: 'Free tier available',
        responseTime: 'Medium',
        accuracy: 'Good'
      },
      local: {
        available: !!process.env.LOCAL_PY_NLP_URL,
        name: 'Local Python NLP',
        models: ['local-lexicon-tfidf'],
        features: ['sentiment-analysis', 'clause-splitting', 'local-categorization'],
        pricing: 'Free (local process)',
        responseTime: 'Fast',
        accuracy: 'Configurable'
      }
    };

    res.json({
      message: 'Provider status retrieved successfully',
      providers,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Provider status error:', error);
    res.status(500).json({ 
      error: 'Server error while retrieving provider status' 
    });
  }
});

module.exports = router;


