const express = require('express');
const { query, validationResult } = require('express-validator');
const {auth} = require('../middleware/auth');
const Feedback = require('../models/Feedback');
const User = require('../models/User');

const router = express.Router();

// @route   GET /api/dashboard/overview
// @desc    Get dashboard overview statistics
// @access  Private
router.get('/overview', auth, async (req, res) => {
  try {
    const userId = req.user.role === 'admin' ? null : req.user._id;
    const filter = userId ? { user: userId } : {};

    // Get total feedback count
    const totalFeedback = await Feedback.countDocuments(filter);

    // Get sentiment distribution
    const sentimentDistribution = await Feedback.aggregate([
      { $match: filter },
      {
        $group: {
          _id: '$sentiment',
          count: { $sum: 1 }
        }
      }
    ]);

    // Get top topics
    const topTopics = await Feedback.aggregate([
      { $match: filter },
      { $unwind: '$topics' },
      {
        $group: {
          _id: '$topics',
          count: { $sum: 1 }
        }
      },
      { $sort: { count: -1 } },
      { $limit: 5 }
    ]);

    // Get recent activity
    const recentActivity = await Feedback.find(filter)
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('user', 'firstName lastName email')
      .select('sentiment topics createdAt user');

    // Calculate sentiment percentages
    const sentimentData = {
      positive: 0,
      neutral: 0,
      negative: 0
    };

    sentimentDistribution.forEach(item => {
      sentimentData[item._id] = item.count;
    });

    const total = Object.values(sentimentData).reduce((a, b) => a + b, 0);
    const sentimentPercentages = {};
    
    Object.keys(sentimentData).forEach(sentiment => {
      sentimentPercentages[sentiment] = total > 0 
        ? Math.round((sentimentData[sentiment] / total) * 100) 
        : 0;
    });

    res.json({
      message: 'Dashboard overview retrieved successfully',
      overview: {
        totalFeedback,
        sentimentDistribution: sentimentData,
        sentimentPercentages,
        topTopics: topTopics.map(topic => ({
          name: topic._id,
          count: topic.count
        })),
        recentActivity
      }
    });

  } catch (error) {
    console.error('Dashboard overview error:', error);
    res.status(500).json({ error: 'Server error while retrieving dashboard overview' });
  }
});

// @route   GET /api/dashboard/trends
// @desc    Get feedback trends over time
// @access  Private
router.get('/trends', auth, async (req, res) => {
  try {
    const { period = '30d', groupBy = 'day' } = req.query;
    const userId = req.user.role === 'admin' ? null : req.user._id;
    const filter = userId ? { user: userId } : {};

    // Calculate date range
    const endDate = new Date();
    const startDate = new Date();
    
    switch (period) {
      case '7d':
        startDate.setDate(endDate.getDate() - 7);
        break;
      case '30d':
        startDate.setDate(endDate.getDate() - 30);
        break;
      case '90d':
        startDate.setDate(endDate.getDate() - 90);
        break;
      case '1y':
        startDate.setFullYear(endDate.getFullYear() - 1);
        break;
    }

    filter.createdAt = { $gte: startDate, $lte: endDate };

    // Determine date format based on grouping
    let dateFormat;
    switch (groupBy) {
      case 'day':
        dateFormat = '%Y-%m-%d';
        break;
      case 'week':
        dateFormat = '%Y-W%U';
        break;
      case 'month':
        dateFormat = '%Y-%m';
        break;
    }

    // Get trends data
    const trends = await Feedback.aggregate([
      { $match: filter },
      {
        $group: {
          _id: {
            date: { $dateToString: { format: dateFormat, date: '$createdAt' } },
            sentiment: '$sentiment'
          },
          count: { $sum: 1 },
          avgScore: { $avg: '$sentimentScore' }
        }
      },
      { $sort: { '_id.date': 1 } }
    ]);

    // Format trends data
    const trendsByDate = {};
    trends.forEach(trend => {
      const date = trend._id.date;
      if (!trendsByDate[date]) {
        trendsByDate[date] = {
          positive: 0,
          neutral: 0,
          negative: 0,
          totalCount: 0,
          avgScore: 0,
          scores: []
        };
      }
      
      trendsByDate[date][trend._id.sentiment] = trend.count;
      trendsByDate[date].totalCount += trend.count;
      trendsByDate[date].scores.push(trend.avgScore);
    });

    // Calculate average scores for each date
    Object.keys(trendsByDate).forEach(date => {
      const scores = trendsByDate[date].scores.filter(score => score !== null);
      trendsByDate[date].avgScore = scores.length > 0 
        ? scores.reduce((a, b) => a + b, 0) / scores.length 
        : 0;
      delete trendsByDate[date].scores;
    });

    const trendsData = Object.entries(trendsByDate).map(([date, data]) => ({
      date,
      ...data
    }));

    res.json({
      message: 'Trends data retrieved successfully',
      trends: trendsData,
      period,
      groupBy,
      dateRange: {
        start: startDate,
        end: endDate
      }
    });

  } catch (error) {
    console.error('Dashboard trends error:', error);
    res.status(500).json({ error: 'Server error while retrieving trends data' });
  }
});

// @route   GET /api/dashboard/topics
// @desc    Get detailed topic analysis
// @access  Private
router.get('/topics', auth, async (req, res) => {
  try {
    const { period = '30d' } = req.query;
    const userId = req.user.role === 'admin' ? null : req.user._id;
    const filter = userId ? { user: userId } : {};

    // Calculate date range
    const endDate = new Date();
    const startDate = new Date();
    
    switch (period) {
      case '7d':
        startDate.setDate(endDate.getDate() - 7);
        break;
      case '30d':
        startDate.setDate(endDate.getDate() - 30);
        break;
      case '90d':
        startDate.setDate(endDate.getDate() - 90);
        break;
      case '1y':
        startDate.setFullYear(endDate.getFullYear() - 1);
        break;
    }

    filter.createdAt = { $gte: startDate, $lte: endDate };

    // Get topic analysis
    const topicAnalysis = await Feedback.aggregate([
      { $match: filter },
      { $unwind: '$topics' },
      {
        $group: {
          _id: '$topics',
          count: { $sum: 1 },
          avgSentimentScore: { $avg: '$sentimentScore' },
          sentimentBreakdown: {
            $push: '$sentiment'
          }
        }
      },
      {
        $addFields: {
          positiveCount: {
            $size: {
              $filter: {
                input: '$sentimentBreakdown',
                cond: { $eq: ['$$this', 'positive'] }
              }
            }
          },
          neutralCount: {
            $size: {
              $filter: {
                input: '$sentimentBreakdown',
                cond: { $eq: ['$$this', 'neutral'] }
              }
            }
          },
          negativeCount: {
            $size: {
              $filter: {
                input: '$sentimentBreakdown',
                cond: { $eq: ['$$this', 'negative'] }
              }
            }
          }
        }
      },
      {
        $addFields: {
          positivePercentage: {
            $round: [
              { $multiply: [{ $divide: ['$positiveCount', '$count'] }, 100] },
              1
            ]
          },
          neutralPercentage: {
            $round: [
              { $multiply: [{ $divide: ['$neutralCount', '$count'] }, 100] },
              1
            ]
          },
          negativePercentage: {
            $round: [
              { $multiply: [{ $divide: ['$negativeCount', '$count'] }, 100] },
              1
            ]
          }
        }
      },
      { $sort: { count: -1 } },
      { $limit: 10 }
    ]);

    // Remove sentimentBreakdown from results
    topicAnalysis.forEach(topic => {
      delete topic.sentimentBreakdown;
    });

    res.json({
      message: 'Topic analysis retrieved successfully',
      topics: topicAnalysis,
      period,
      dateRange: {
        start: startDate,
        end: endDate
      }
    });

  } catch (error) {
    console.error('Dashboard topics error:', error);
    res.status(500).json({ error: 'Server error while retrieving topic analysis' });
  }
});

// @route   GET /api/dashboard/insights
// @desc    Get AI-generated insights and recommendations
// @access  Private
router.get('/insights', auth, async (req, res) => {
  try {
    const userId = req.user.role === 'admin' ? null : req.user._id;
    const filter = userId ? { user: userId } : {};

    // Get recent feedback for analysis
    const recentFeedback = await Feedback.find(filter)
      .sort({ createdAt: -1 })
      .limit(50)
      .select('sentiment sentimentScore topics keywords createdAt');

    if (recentFeedback.length === 0) {
      return res.json({
        message: 'No feedback available for insights',
        insights: [],
        recommendations: []
      });
    }

    // Calculate insights
    const totalFeedback = recentFeedback.length;
    const positiveFeedback = recentFeedback.filter(f => f.sentiment === 'positive').length;
    const negativeFeedback = recentFeedback.filter(f => f.sentiment === 'negative').length;
    const neutralFeedback = recentFeedback.filter(f => f.sentiment === 'neutral').length;

    const positivePercentage = Math.round((positiveFeedback / totalFeedback) * 100);
    const negativePercentage = Math.round((negativeFeedback / totalFeedback) * 100);
    const neutralPercentage = Math.round((neutralFeedback / totalFeedback) * 100);

    // Get top topics
    const topicCounts = {};
    recentFeedback.forEach(feedback => {
      feedback.topics.forEach(topic => {
        topicCounts[topic] = (topicCounts[topic] || 0) + 1;
      });
    });

    const topTopics = Object.entries(topicCounts)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5)
      .map(([topic, count]) => ({ topic, count }));

    // Generate insights
    const insights = [];

    if (negativePercentage > 50) {
      insights.push({
        type: 'warning',
        title: 'High Negative Feedback Rate',
        message: `${negativePercentage}% of recent feedback is negative. This indicates areas that need immediate attention.`,
        priority: 'high'
      });
    }

    if (positivePercentage > 70) {
      insights.push({
        type: 'success',
        title: 'Excellent Customer Satisfaction',
        message: `${positivePercentage}% of recent feedback is positive. Keep up the great work!`,
        priority: 'low'
      });
    }

    // Generate recommendations
    const recommendations = [];

    if (negativePercentage > 50) {
      recommendations.push({
        type: 'improvement',
        title: 'Address Negative Feedback',
        description: 'Review and address the most common complaints in negative feedback.',
        action: 'Analyze negative feedback patterns and implement solutions.',
        priority: 'high'
      });
    }

    if (topTopics.length > 0) {
      const topTopic = topTopics[0];
      if (topTopic.count > totalFeedback * 0.3) {
        recommendations.push({
          type: 'focus',
          title: 'Focus on Top Topic',
          description: `${topTopic.topic} appears in ${Math.round((topTopic.count / totalFeedback) * 100)}% of feedback.`,
          action: 'Consider this topic as a priority area for improvement.',
          priority: 'medium'
        });
      }
    }

    res.json({
      message: 'Insights and recommendations retrieved successfully',
      insights,
      recommendations,
      summary: {
        totalFeedback,
        positivePercentage,
        neutralPercentage,
        negativePercentage,
        topTopics
      }
    });

  } catch (error) {
    console.error('Dashboard insights error:', error);
    res.status(500).json({ error: 'Server error while retrieving insights' });
  }
});

module.exports = router;
