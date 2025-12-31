import React, { useState } from 'react';
import { useQuery } from 'react-query';
import { apiHelpers } from '../services/api';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  AreaChart,
  Area
} from 'recharts';
import {
  TrendingUp,
  TrendingDown,
  MessageSquare,
  ThumbsUp,
  ThumbsDown,
  Minus,
  AlertTriangle,
  CheckCircle,
  Info
} from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';

const Dashboard = () => {
  const [selectedPeriod, setSelectedPeriod] = useState('30d');
  const [selectedGroupBy, setSelectedGroupBy] = useState('day');

  // Fetch dashboard data
  const { data: overviewData, isLoading: overviewLoading } = useQuery(
    ['dashboard-overview'],
    apiHelpers.getDashboardOverview,
    { refetchInterval: 30000 } // Refresh every 30 seconds
  );

  const { data: trendsData, isLoading: trendsLoading } = useQuery(
    ['dashboard-trends', selectedPeriod, selectedGroupBy],
    () => apiHelpers.getTrends(selectedPeriod, selectedGroupBy),
    { refetchInterval: 60000 } // Refresh every minute
  );

  const { data: topicsData, isLoading: topicsLoading } = useQuery(
    ['dashboard-topics'],
    () => apiHelpers.getTopics(6),
    { refetchInterval: 60000 }
  );

  const { data: insightsData, isLoading: insightsLoading } = useQuery(
    ['dashboard-insights'],
    apiHelpers.getInsights,
    { refetchInterval: 120000 } // Refresh every 2 minutes
  );

  if (overviewLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const overview = overviewData?.overview;
  const trends = trendsData?.trends;
  const topics = topicsData?.topics;
  const insights = insightsData?.insights;

  // Colors for charts
  const COLORS = ['#22c55e', '#f59e0b', '#ef4444', '#3b82f6', '#8b5cf6', '#ec4899'];

  // Sentiment data for pie chart
  const sentimentData = overview?.sentimentDistribution ? [
    { name: 'Positive', value: overview.sentimentDistribution.positive, color: '#22c55e' },
    { name: 'Neutral', value: overview.sentimentDistribution.neutral, color: '#f59e0b' },
    { name: 'Negative', value: overview.sentimentDistribution.negative, color: '#ef4444' }
  ] : [];

  // Topics data for bar chart
  const topicsChartData = topics?.statistics?.map(topic => ({
    name: topic.name.charAt(0).toUpperCase() + topic.name.slice(1),
    count: topic.count,
    confidence: Math.round(topic.confidence * 100)
  })) || [];

  // Activity data for line chart
  const activityData = overview?.activityChartData || [];

  // Calculate metrics
  const totalFeedback = overview?.totalFeedback || 0;
  const positivePercentage = totalFeedback > 0 
    ? Math.round((overview?.sentimentDistribution?.positive || 0) / totalFeedback * 100)
    : 0;
  const negativePercentage = totalFeedback > 0
    ? Math.round((overview?.sentimentDistribution?.negative || 0) / totalFeedback * 100)
    : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="sm:flex sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="mt-2 text-sm text-gray-700">
            Overview of your customer feedback and insights
          </p>
        </div>
        <div className="mt-4 sm:mt-0">
          <div className="flex space-x-2">
            <select
              value={selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value)}
              className="input py-1 text-sm"
            >
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="90d">Last 90 days</option>
              <option value="1y">Last year</option>
            </select>
            <select
              value={selectedGroupBy}
              onChange={(e) => setSelectedGroupBy(e.target.value)}
              className="input py-1 text-sm"
            >
              <option value="day">By Day</option>
              <option value="week">By Week</option>
              <option value="month">By Month</option>
            </select>
          </div>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card">
          <div className="card-body">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <MessageSquare className="h-8 w-8 text-primary-600" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">Total Feedback</dt>
                  <dd className="text-lg font-medium text-gray-900">{totalFeedback}</dd>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-body">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <ThumbsUp className="h-8 w-8 text-success-600" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">Positive</dt>
                  <dd className="text-lg font-medium text-gray-900">{positivePercentage}%</dd>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-body">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <ThumbsDown className="h-8 w-8 text-danger-600" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">Negative</dt>
                  <dd className="text-lg font-medium text-gray-900">{negativePercentage}%</dd>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-body">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <TrendingUp className="h-8 w-8 text-warning-600" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">Avg Score</dt>
                  <dd className="text-lg font-medium text-gray-900">
                    {overview?.avgSentimentScore ? Math.round(overview.avgSentimentScore * 100) / 100 : 0}
                  </dd>
                </dl>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Sentiment Distribution */}
        <div className="card">
          <div className="card-header">
            <h3 className="text-lg font-medium text-gray-900">Sentiment Distribution</h3>
          </div>
          <div className="card-body">
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={sentimentData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {sentimentData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Topics Distribution */}
        <div className="card">
          <div className="card-header">
            <h3 className="text-lg font-medium text-gray-900">Top Topics</h3>
          </div>
          <div className="card-body">
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topicsChartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="count" fill="#3b82f6" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Activity Trends */}
      <div className="card">
        <div className="card-header">
          <h3 className="text-lg font-medium text-gray-900">Activity Trends</h3>
        </div>
        <div className="card-body">
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={activityData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Area type="monotone" dataKey="positive" stackId="1" stroke="#22c55e" fill="#22c55e" />
                <Area type="monotone" dataKey="neutral" stackId="1" stroke="#f59e0b" fill="#f59e0b" />
                <Area type="monotone" dataKey="negative" stackId="1" stroke="#ef4444" fill="#ef4444" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Insights and Recommendations */}
      {insights && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Insights */}
          <div className="card">
            <div className="card-header">
              <h3 className="text-lg font-medium text-gray-900">Key Insights</h3>
            </div>
            <div className="card-body">
              <div className="space-y-4">
                {insights.insights?.slice(0, 3).map((insight, index) => (
                  <div key={index} className="flex items-start space-x-3">
                    <div className="flex-shrink-0">
                      {insight.type === 'positive' && <CheckCircle className="h-5 w-5 text-success-600" />}
                      {insight.type === 'warning' && <AlertTriangle className="h-5 w-5 text-warning-600" />}
                      {insight.type === 'info' && <Info className="h-5 w-5 text-primary-600" />}
                    </div>
                    <div className="flex-1">
                      <h4 className="text-sm font-medium text-gray-900">{insight.title}</h4>
                      <p className="text-sm text-gray-600">{insight.message}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Recommendations */}
          <div className="card">
            <div className="card-header">
              <h3 className="text-lg font-medium text-gray-900">Recommendations</h3>
            </div>
            <div className="card-body">
              <div className="space-y-4">
                {insights.recommendations?.slice(0, 3).map((rec, index) => (
                  <div key={index} className="flex items-start space-x-3">
                    <div className="flex-shrink-0">
                      <div className="h-5 w-5 rounded-full bg-primary-100 flex items-center justify-center">
                        <span className="text-xs font-medium text-primary-800">{index + 1}</span>
                      </div>
                    </div>
                    <div className="flex-1">
                      <h4 className="text-sm font-medium text-gray-900">Focus on {rec.topic}</h4>
                      <p className="text-sm text-gray-600">{rec.action}</p>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium mt-1 ${
                        rec.priority === 'high' ? 'bg-danger-100 text-danger-800' :
                        rec.priority === 'medium' ? 'bg-warning-100 text-warning-800' :
                        'bg-success-100 text-success-800'
                      }`}>
                        {rec.priority} priority
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;


