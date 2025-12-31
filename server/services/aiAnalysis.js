const OpenAI = require('openai');
const { HfInference } = require('@huggingface/inference');

class AIAnalysisService {
  constructor() {
    // Initialize OpenAI
    this.openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY
    });

    // Initialize HuggingFace
    this.hf = new HfInference(process.env.HUGGINGFACE_API_KEY);

    // Default models
    this.defaultModels = {
      sentiment: 'distilbert/distilbert-base-uncased-finetuned-sst-2-english',
      topic: 'facebook/bart-large-mnli'
    };

    // Local Python API base URL (FastAPI)
    this.localPythonApiBaseUrl = process.env.LOCAL_PY_NLP_URL || 'http://127.0.0.1:8001';
  }

  // Detect language of the text
  async detectLanguage(text, { useOnline = true } = {}) {
    try {
      if (!useOnline || !process.env.HUGGINGFACE_API_KEY) {
        // Fallback: simple language detection based on common words
        const germanWords = ['der', 'die', 'das', 'und', 'ist', 'sind', 'haben', 'wird', 'kann', 'muss'];
        const englishWords = ['the', 'and', 'is', 'are', 'have', 'will', 'can', 'must', 'should', 'would'];
        
        const textLower = text.toLowerCase();
        const germanCount = germanWords.filter(word => textLower.includes(word)).length;
        const englishCount = englishWords.filter(word => textLower.includes(word)).length;
        
        return germanCount > englishCount ? 'de' : 'en';
      }

      const result = await this.hf.translation({
        model: 'Helsinki-NLP/opus-mt-de-en',
        inputs: text.substring(0, 100) // Limit text length for API
      });

      // If translation succeeds, it's likely German
      return 'de';
    } catch (error) {
      // Default to English if detection fails
      return 'en';
    }
  }

  // Analyze using local Python API (no external providers)
  async analyzeWithLocalPython(textOrArray, categories = [], returnMagnitude = true) {
    try {
      const url = `${this.localPythonApiBaseUrl}/analyze`;
      const payload = {
        text: textOrArray,
        categories,
        return_magnitude: returnMagnitude
      };

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const txt = await response.text();
        throw new Error(`Local Python API error ${response.status}: ${txt}`);
      }

      const data = await response.json();
      // Expected: array of { text, sentiment (-1..1), magnitude?, category|null }
      if (!Array.isArray(data)) {
        throw new Error('Local Python API returned unexpected format');
      }
      return data;
    } catch (err) {
      console.error('Local Python analysis error:', err.message || err);
      throw err;
    }
  }

  // Analyze sentiment using OpenAI
  async analyzeSentimentOpenAI(text, language = 'en') {
    try {
      const prompt = language === 'de' 
        ? `Analysiere das Sentiment des folgenden deutschen Textes. Antworte nur mit: "positive", "neutral" oder "negative". Text: ${text}`
        : `Analyze the sentiment of the following text. Respond only with: "positive", "neutral", or "negative". Text: ${text}`;

      const completion = await this.openai.chat.completions.create({
        model: "gpt-3.5-turbo",
        messages: [
          {
            role: "system",
            content: "You are a sentiment analysis expert. Always respond with exactly one word: positive, neutral, or negative."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        max_tokens: 10,
        temperature: 0.1
      });

      const sentiment = completion.choices[0].message.content.trim().toLowerCase();
      
      // Map sentiment to score
      const sentimentScore = {
        'positive': 0.8,
        'neutral': 0.0,
        'negative': -0.8
      }[sentiment] || 0.0;

      return {
        sentiment,
        sentimentScore,
        confidence: 0.9,
        provider: 'openai',
        model: 'gpt-3.5-turbo'
      };
    } catch (error) {
      console.error('OpenAI sentiment analysis error:', error);
      throw new Error('Failed to analyze sentiment with OpenAI');
    }
  }

  // Analyze sentiment using HuggingFace
  async analyzeSentimentHuggingFace(text) {
    try {
      // Direkter HTTP Request an HuggingFace API
      const response = await fetch(
        'https://router.huggingface.co/models/distilbert/distilbert-base-uncased-finetuned-sst-2-english',
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${process.env.HUGGINGFACE_API_KEY}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ inputs: text })
        }
      );

      if (!response.ok) {
        const errorData = await response.text();
        throw new Error(`HTTP ${response.status}: ${errorData}`);
      }

      const result = await response.json();
      
      console.log('HuggingFace sentiment result:', JSON.stringify(result, null, 2));

      // Map HuggingFace labels to our sentiment categories
      const labelMapping = {
        'LABEL_0': 'negative',
        'LABEL_1': 'positive',
        'NEGATIVE': 'negative',
        'POSITIVE': 'positive'
      };

      const sentiment = labelMapping[result[0].label] || 'neutral';
      const confidence = result[0].score;
      
      // Convert confidence to sentiment score (-1 to 1)
      let sentimentScore = 0;
      if (sentiment === 'positive') sentimentScore = confidence;
      else if (sentiment === 'negative') sentimentScore = -confidence;

      return {
        sentiment,
        sentimentScore,
        confidence,
        provider: 'huggingface',
        model: this.defaultModels.sentiment
      };
    } catch (error) {
      console.error('HuggingFace sentiment analysis error:', error.message);
      
      
      throw new Error(`Failed to analyze sentiment: ${error.message}`);
    }
  }

  // Detect topics using OpenAI
  async detectTopicsOpenAI(text, language = 'en') {
    try {
      const topics = ['support', 'delivery', 'price', 'quality', 'product', 'service'];
      
      const prompt = language === 'de'
        ? `Identifiziere die relevanten Themen aus dem folgenden deutschen Text. Wähle aus: ${topics.join(', ')}. Antworte nur mit den relevanten Themen, getrennt durch Kommas. Text: ${text}`
        : `Identify the relevant topics from the following text. Choose from: ${topics.join(', ')}. Respond only with the relevant topics, separated by commas. Text: ${text}`;

      const completion = await this.openai.chat.completions.create({
        model: "gpt-3.5-turbo",
        messages: [
          {
            role: "system",
            content: "You are a topic classification expert. Always respond with only the relevant topics, separated by commas."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        max_tokens: 50,
        temperature: 0.1
      });

      const topicsText = completion.choices[0].message.content.trim();
      const detectedTopics = topicsText.split(',').map(t => t.trim().toLowerCase());
      
      // Filter and validate topics
      const validTopics = detectedTopics
        .filter(topic => topics.includes(topic))
        .map(topic => ({
          name: topic,
          confidence: 0.85
        }));

      return validTopics;
    } catch (error) {
      console.error('OpenAI topic detection error:', error);
      throw new Error('Failed to detect topics with OpenAI');
    }
  }

  //kommen hier noch nicht hinb
  // Detect topics using HuggingFace
  async detectTopicsHuggingFace(text) {
      console.log("ösudgewöi8terdseöt8ugefhzöuitgwruiöte48u7tg")
    try {
      const candidateLabels = ['support', 'delivery', 'price', 'quality', 'product', 'service'];

      // Direkter HTTP Request für Zero-Shot Classification
      const response = await fetch(
        'https://router.huggingface.co/models/facebook/bart-large-mnli',
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${process.env.HUGGINGFACE_API_KEY}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            inputs: text,
            parameters: {
              candidate_labels: candidateLabels,
              multi_label: true
            }
          })
        }
      );

      if (!response.ok) {
        const errorData = await response.text();
        throw new Error(`HTTP ${response.status}: ${errorData}`);
      }

      const result = await response.json();
      
      console.log('HuggingFace topics result:', JSON.stringify(result, null, 2));

      // Filter topics with confidence > 0.3
      const topics = result.labels
        .map((label, index) => ({
          name: label,
          confidence: result.scores[index]
        }))
        .filter(topic => topic.confidence > 0.3)
        .sort((a, b) => b.confidence - a.confidence);

      return topics;
    } catch (error) {
      console.error('HuggingFace topic detection error:', error.message);
      
      // Fallback to OpenAI if available
      if (process.env.OPENAI_API_KEY) {
        console.log('Falling back to OpenAI for topic detection');
        return this.detectTopicsOpenAI(text, 'en');
      }
      
      // Fallback: Simple topic detection
      const topics = ['support', 'delivery', 'price', 'quality', 'product', 'service'];
      const textLower = text.toLowerCase();
      const detected = topics.filter(topic => 
        textLower.includes(topic)
      ).map(topic => ({
        name: topic,
        confidence: 0.7
      }));
      
      return detected;
    }
  }


  // Extract keywords
  async extractKeywords(text, language = 'en') {
    try {
      const prompt = language === 'de'
        ? `Extrahiere 5-8 wichtige Schlüsselwörter aus dem folgenden deutschen Text. Antworte nur mit den Wörtern, getrennt durch Kommas. Text: ${text}`
        : `Extract 5-8 important keywords from the following text. Respond only with the words, separated by commas. Text: ${text}`;

      const completion = await this.openai.chat.completions.create({
        model: "gpt-3.5-turbo",
        messages: [
          {
            role: "system",
            content: "You are a keyword extraction expert. Always respond with only the keywords, separated by commas."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        max_tokens: 100,
        temperature: 0.3
      });

      const keywordsText = completion.choices[0].message.content.trim();
      return keywordsText.split(',').map(k => k.trim()).filter(k => k.length > 0);
    } catch (error) {
      console.error('Keyword extraction error:', error);
      // Fallback: simple keyword extraction
      const words = text.toLowerCase()
        .replace(/[^\w\s]/g, '')
        .split(/\s+/)
        .filter(word => word.length > 3)
        .slice(0, 5);
      return words;
    }
  }

  // Test HuggingFace connection
  async testHuggingFaceConnection() {
    try {
      const response = await fetch(
        'https://router.huggingface.co/models/distilbert/distilbert-base-uncased-finetuned-sst-2-english',
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${process.env.HUGGINGFACE_API_KEY}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ inputs: 'Test connection' })
        }
      );

      return {
        connected: response.ok,
        status: response.status,
        statusText: response.statusText
      };
    } catch (error) {
      return {
        connected: false,
        error: error.message
      };
    }
  }


  // Main analysis function
async analyzeFeedback(text, preferredProvider = 'huggingface', categories = []) {
    const startTime = Date.now();
    
    try {
      // When using local provider, avoid any external checks
      const isLocalPreferred = preferredProvider === 'local' || preferredProvider === 'local-python';

      // Optionally test HF only if not local
      if (!isLocalPreferred) {
        const connectionTest = await this.testHuggingFaceConnection();
        console.log('HF Connection test:', connectionTest);
      }

      // Detect language (force offline when local)
      const language = await this.detectLanguage(text, { useOnline: !isLocalPreferred });
      
      let sentimentResult, topicsResult, keywords;
      
      // If local Python API is preferred, use it exclusively (offline mode)
      try {
        if (!isLocalPreferred) {
          throw new Error('Local provider not selected');
        }
        const localResults = await this.analyzeWithLocalPython(text, categories, true);
        // Weighted sentiment with dominance rule
        let weightedSum = 0;
        let totalWeight = 0;
        let positiveWeight = 0;
        let negativeWeight = 0;
        let positiveCount = 0;
        let negativeCount = 0;
        for (const r of localResults) {
          const w = typeof r.magnitude === 'number' && r.magnitude > 0 ? r.magnitude : 1;
          const s = typeof r.sentiment === 'number' ? r.sentiment : 0;
          weightedSum += s * w;
          totalWeight += w;
          if (s > 0.1) { positiveWeight += s * w; positiveCount++; }
          else if (s < -0.1) { negativeWeight += (-s) * w; negativeCount++; }
        }
        const avgWeighted = totalWeight > 0 ? weightedSum / totalWeight : 0;
        let overallLabel = 'neutral';
        if (negativeWeight > positiveWeight * 1.2 || negativeCount >= positiveCount + 1 || avgWeighted <= -0.15) {
          overallLabel = 'negative';
        } else if (positiveWeight > negativeWeight * 1.2 || positiveCount >= negativeCount + 1 || avgWeighted >= 0.15) {
          overallLabel = 'positive';
        }

        // Per-category sentiment aggregation
        const categoryToAgg = new Map();
        for (const r of localResults) {
          if (!r.category) continue;
          const w = typeof r.magnitude === 'number' && r.magnitude > 0 ? r.magnitude : 1;
          const s = typeof r.sentiment === 'number' ? r.sentiment : 0;
          if (!categoryToAgg.has(r.category)) {
            categoryToAgg.set(r.category, { weightedSum: 0, total: 0 });
          }
          const agg = categoryToAgg.get(r.category);
          agg.weightedSum += s * w;
          agg.total += w;
        }
        const extractedTopics = Array.from(categoryToAgg.entries()).map(([name, agg]) => {
          const score = agg.total > 0 ? agg.weightedSum / agg.total : 0;
          const sentiment = score >= 0.1 ? 'positive' : score <= -0.1 ? 'negative' : 'neutral';
          return { name, confidence: Math.min(0.95, 0.5 + Math.abs(score)), sentiment };
        });

        sentimentResult = {
          sentiment: overallLabel,
          sentimentScore: avgWeighted,
          confidence: Math.min(0.95, 0.5 + Math.abs(avgWeighted)),
          provider: 'local-python',
          model: 'local-lexicon-tfidf'
        };
        topicsResult = extractedTopics;
        keywords = []; // optional: skip keywords in offline path
      } catch (localErr) {
        // If local was PREFERRED, do not fall back silently
        if (isLocalPreferred) {
          console.error('Local Python analysis failed and no fallback allowed for local preference:', localErr.message);
          throw new Error(`Local NLP analysis failed: ${localErr.message}`);
        }

        // Fallback to previous providers if local API not available and was not explicitly requested as only option
        // Analyze sentiment
        if (preferredProvider === 'openai' && process.env.OPENAI_API_KEY) {
          sentimentResult = await this.analyzeSentimentOpenAI(text, language);
        } else if (process.env.HUGGINGFACE_API_KEY) {
          sentimentResult = await this.analyzeSentimentHuggingFace(text);
        } else {
          throw new Error('No AI provider available');
        }

        // Detect topics
        if (preferredProvider === 'openai' && process.env.OPENAI_API_KEY) {
          topicsResult = await this.detectTopicsOpenAI(text, language);
        } else if (process.env.HUGGINGFACE_API_KEY) {
          topicsResult = await this.detectTopicsHuggingFace(text);
        } else {
          topicsResult = [];
        }

        // Extract keywords
        keywords = await this.extractKeywords(text, language);
      }

      const processingTime = Date.now() - startTime;

      return {
        sentiment: sentimentResult.sentiment,
        sentimentScore: sentimentResult.sentimentScore,
        topics: topicsResult,
        keywords,
        language,
        analysisMetadata: {
          aiProvider: sentimentResult.provider,
          model: sentimentResult.model,
          processingTime,
          confidence: sentimentResult.confidence
        }
      };
    } catch (error) {
      console.error('AI analysis error:', error);
      throw error;
    }
  }
}

module.exports = new AIAnalysisService();
