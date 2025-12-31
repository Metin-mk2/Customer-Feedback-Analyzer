import React, { useState } from 'react';
import { useMutation, useQuery } from 'react-query';
import { apiHelpers } from '../services/api';
import { Brain, Zap, BarChart3, GitCompare, FileText, Settings } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';
import toast from 'react-hot-toast';

const Analysis = () => {
  const [activeTab, setActiveTab] = useState('analyze');
  const [text, setText] = useState('');
  const [selectedProvider, setSelectedProvider] = useState('local');
  const [selectedLanguage, setSelectedLanguage] = useState('auto');

  // Get provider status
  const { data: providerStatus, isLoading: providerStatusLoading } = useQuery(
    'provider-status',
    apiHelpers.getProviderStatus,
    { refetchInterval: 60000 }
  );

  // Analyze text mutation
  const analyzeMutation = useMutation(apiHelpers.analyzeText, {
    onSuccess: (data) => {
      toast.success('Analysis completed successfully!');
    },
    onError: (error) => {
      const message = error.response?.data?.error || 'Analysis failed';
      toast.error(message);
    },
  });

  // Compare providers mutation
  const compareMutation = useMutation(apiHelpers.compareProviders, {
    onSuccess: (data) => {
      toast.success('Provider comparison completed!');
    },
    onError: (error) => {
      const message = error.response?.data?.error || 'Comparison failed';
      toast.error(message);
    },
  });

  // Batch analysis mutation
  const batchMutation = useMutation(apiHelpers.batchAnalysis, {
    onSuccess: (data) => {
      toast.success(`Batch analysis completed: ${data.summary.successful}/${data.summary.total} successful`);
    },
    onError: (error) => {
      const message = error.response?.data?.error || 'Batch analysis failed';
      toast.error(message);
    },
  });

  const handleAnalyze = () => {
    if (!text.trim()) {
      toast.error('Please enter some text to analyze');
      return;
    }
    analyzeMutation.mutate({
      text,
      language: selectedLanguage,
      aiProvider: selectedProvider,
      categories: ['support', 'delivery', 'price', 'quality', 'product', 'service']
    });
  };

  const handleCompare = () => {
    if (!text.trim()) {
      toast.error('Please enter some text to compare');
      return;
    }
    compareMutation.mutate(text);
  };

  const handleBatchAnalysis = () => {
    const texts = text.split('\n').filter(t => t.trim()).map(t => ({ text: t.trim() }));
    if (texts.length === 0) {
      toast.error('Please enter some text to analyze');
      return;
    }
    if (texts.length > 10) {
      toast.error('Maximum 10 texts allowed for batch analysis');
      return;
    }
    batchMutation.mutate({
      texts,
      aiProvider: selectedProvider,
      categories: ['support', 'delivery', 'price', 'quality', 'product', 'service']
    });
  };

  const getSentimentColor = (sentiment) => {
    switch (sentiment) {
      case 'positive':
        return 'text-success-600 bg-success-100';
      case 'negative':
        return 'text-danger-600 bg-danger-100';
      case 'neutral':
        return 'text-warning-600 bg-warning-100';
      default:
        return 'text-gray-600 bg-gray-100';
    }
  };

  const getSentimentIcon = (sentiment) => {
    switch (sentiment) {
      case 'positive':
        return '😊';
      case 'negative':
        return '😞';
      case 'neutral':
        return '😐';
      default:
        return '🤔';
    }
  };

  const renderAnalysisResults = () => {
    const data = analyzeMutation.data;
    if (!data) return null;

    return (
      <div className="card">
        <div className="card-header">
          <h3 className="text-lg font-medium text-gray-900">Analysis Results</h3>
        </div>
        <div className="card-body">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Sentiment */}
            <div>
              <h4 className="text-sm font-medium text-gray-700 mb-2">Sentiment</h4>
              <div className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${getSentimentColor(data.analysis.sentiment)}`}>
                <span className="mr-2">{getSentimentIcon(data.analysis.sentiment)}</span>
                {data.analysis.sentiment.charAt(0).toUpperCase() + data.analysis.sentiment.slice(1)}
              </div>
            </div>

            {/* Topics */}
            <div>
              <h4 className="text-sm font-medium text-gray-700 mb-2">Detected Categories</h4>
              <div className="flex flex-wrap gap-2">
                {data.analysis.topics?.map((topic, index) => (
                  <span
                    key={index}
                    className={`badge ${getSentimentColor(topic.sentiment || data.analysis.sentiment)}`}
                    title={topic.sentiment ? `Sentiment: ${topic.sentiment}` : undefined}
                  >
                    {topic.name}
                  </span>
                ))}
              </div>
            </div>

            {/* Keywords */}
            <div>
              <h4 className="text-sm font-medium text-gray-700 mb-2">Keywords</h4>
              <div className="flex flex-wrap gap-1">
                {data.analysis.keywords?.map((keyword, index) => (
                  <span key={index} className="badge badge-neutral">
                    {keyword}
                  </span>
                ))}
              </div>
            </div>

            {/* Language */}
            <div>
              <h4 className="text-sm font-medium text-gray-700 mb-2">Language</h4>
              <span className="badge badge-info">
                {data.analysis.language === 'de' ? 'Deutsch' : 'English'}
              </span>
            </div>
          </div>

          {/* AI Provider Info */}
          <div className="mt-6 p-4 bg-gray-50 rounded-md">
            <h4 className="text-sm font-medium text-gray-700 mb-2">AI Provider Details</h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <span className="text-gray-500">Provider:</span>
                <p className="font-medium">{data.analysis.metadata.aiProvider}</p>
              </div>
              <div>
                <span className="text-gray-500">Model:</span>
                <p className="font-medium">{data.analysis.metadata.model}</p>
              </div>
              <div>
                <span className="text-gray-500">Processing Time:</span>
                <p className="font-medium">{data.analysis.metadata.processingTime}ms</p>
              </div>
              <div>
                <span className="text-gray-500">Confidence:</span>
                <p className="font-medium">{Math.round(data.analysis.metadata.confidence * 100)}%</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderComparisonResults = () => {
    const data = compareMutation.data;
    if (!data) return null;

    return (
      <div className="card">
        <div className="card-header">
          <h3 className="text-lg font-medium text-gray-900">Provider Comparison</h3>
        </div>
        <div className="card-body">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {data.results.openai && (
              <div className="p-4 border border-gray-200 rounded-md">
                <h4 className="font-medium text-gray-900 mb-3">OpenAI Results</h4>
                <div className="space-y-2 text-sm">
                  <p><span className="font-medium">Sentiment:</span> {data.results.openai.sentiment}</p>
                  <p><span className="font-medium">Score:</span> {data.results.openai.sentimentScore.toFixed(3)}</p>
                  <p><span className="font-medium">Processing Time:</span> {data.results.openai.processingTime}ms</p>
                  <p><span className="font-medium">Confidence:</span> {(data.results.openai.confidence * 100).toFixed(1)}%</p>
                </div>
              </div>
            )}

            {data.results.huggingface && (
              <div className="p-4 border border-gray-200 rounded-md">
                <h4 className="font-medium text-gray-900 mb-3">HuggingFace Results</h4>
                <div className="space-y-2 text-sm">
                  <p><span className="font-medium">Sentiment:</span> {data.results.huggingface.sentiment}</p>
                  <p><span className="font-medium">Score:</span> {data.results.huggingface.sentimentScore.toFixed(3)}</p>
                  <p><span className="font-medium">Processing Time:</span> {data.results.huggingface.processingTime}ms</p>
                  <p><span className="font-medium">Confidence:</span> {(data.results.huggingface.confidence * 100).toFixed(1)}%</p>
                </div>
              </div>
            )}
          </div>

          {data.comparison && (
            <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-md">
              <h4 className="font-medium text-blue-900 mb-3">Comparison Analysis</h4>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <span className="text-blue-600">Sentiment Match:</span>
                  <p className="font-medium">{data.comparison.sentimentMatch ? '✅ Yes' : '❌ No'}</p>
                </div>
                <div>
                  <span className="text-blue-600">Score Difference:</span>
                  <p className="font-medium">{data.comparison.sentimentScoreDifference.toFixed(3)}</p>
                </div>
                <div>
                  <span className="text-blue-600">Topic Overlap:</span>
                  <p className="font-medium">{data.comparison.topicOverlap.overlapPercentage.toFixed(1)}%</p>
                </div>
                <div>
                  <span className="text-blue-600">Time Difference:</span>
                  <p className="font-medium">{data.comparison.processingTimeDifference}ms</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderBatchResults = () => {
    const data = batchMutation.data;
    if (!data) return null;

    return (
      <div className="card">
        <div className="card-header">
          <h3 className="text-lg font-medium text-gray-900">Batch Analysis Results</h3>
        </div>
        <div className="card-body">
          <div className="mb-4 p-4 bg-green-50 border border-green-200 rounded-md">
            <h4 className="font-medium text-green-900 mb-2">Summary</h4>
            <p className="text-sm text-green-700">
              {data.summary.successful} successful, {data.summary.failed} failed out of {data.summary.total} total
            </p>
          </div>

          <div className="space-y-4">
            {data.results.map((result, index) => (
              <div key={index} className="p-4 border border-gray-200 rounded-md">
                <h5 className="font-medium text-gray-900 mb-2">Item {index + 1}</h5>
                <p className="text-sm text-gray-600 mb-2">{result.text}</p>
                <div className="flex flex-wrap gap-2">
                  <span className={`badge ${getSentimentColor(result.analysis.sentiment)}`}>
                    {result.analysis.sentiment}
                  </span>
                  {result.analysis.topics?.map((topic, tIndex) => (
                    <span key={tIndex} className="badge badge-info">
                      {topic.name}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {data.errors.length > 0 && (
            <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-md">
              <h4 className="font-medium text-red-900 mb-2">Errors</h4>
              {data.errors.map((error, index) => (
                <div key={index} className="text-sm text-red-700">
                  <strong>Item {error.id}:</strong> {error.error}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">AI Analysis Tools</h1>
        <p className="mt-2 text-sm text-gray-700">
          Advanced AI-powered text analysis, provider comparison, and batch processing
        </p>
      </div>

      {/* Provider Status */}
      {providerStatusLoading ? (
        <div className="card">
          <div className="card-header">
            <h3 className="text-lg font-medium text-gray-900 flex items-center">
              <Settings className="h-5 w-5 mr-2" />
              AI Provider Status
            </h3>
          </div>
          <div className="card-body">
            <div className="flex justify-center">
              <LoadingSpinner />
            </div>
          </div>
        </div>
      ) : providerStatus ? (
        <div className="card">
          <div className="card-header">
            <h3 className="text-lg font-medium text-gray-900 flex items-center">
              <Settings className="h-5 w-5 mr-2" />
              AI Provider Status
            </h3>
          </div>
          <div className="card-body">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-3 border rounded-md">
                <h4 className="font-medium text-gray-900">OpenAI</h4>
                <p className="text-sm text-gray-600">
                  Available: <span className={providerStatus.providers.openai.available ? 'text-success-600' : 'text-danger-600'}>
                    {providerStatus.providers.openai.available ? 'connected' : 'disconnected'}
                  </span>
                </p>
              </div>
              <div className="p-3 border rounded-md">
                <h4 className="font-medium text-gray-900">HuggingFace</h4>
                <p className="text-sm text-gray-600">
                  Available: <span className={providerStatus.providers.huggingface.available ? 'text-success-600' : 'text-danger-600'}>
                    {providerStatus.providers.huggingface.available ? 'connected' : 'disconnected'}
                  </span>
                </p>
              </div>
              <div className="p-3 border rounded-md">
                <h4 className="font-medium text-gray-900">Local Python NLP</h4>
                <p className="text-sm text-gray-600">
                  Available: <span className={providerStatus.providers.local?.available ? 'text-success-600' : 'text-danger-600'}>
                    {providerStatus.providers.local?.available ? 'configured' : 'not configured'}
                  </span>
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="card">
          <div className="card-header">
            <h3 className="text-lg font-medium text-gray-900 flex items-center">
              <Settings className="h-5 w-5 mr-2" />
              AI Provider Status
            </h3>
          </div>
          <div className="card-body">
            <div className="text-center text-gray-500">
              <p>Failed to load provider status</p>
            </div>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          {[
            { id: 'analyze', name: 'Text Analysis', icon: Brain },
            { id: 'compare', name: 'Provider Comparison', icon: GitCompare },
            { id: 'batch', name: 'Batch Analysis', icon: FileText },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`py-2 px-1 border-b-2 font-medium text-sm flex items-center ${
                  activeTab === tab.id
                    ? 'border-primary-500 text-primary-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <Icon className="h-4 w-4 mr-2" />
                {tab.name}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Tab Content */}
      <div className="space-y-6">
        {/* Text Analysis Tab */}
        {activeTab === 'analyze' && (
          <>
            <div className="card">
              <div className="card-header">
                <h3 className="text-lg font-medium text-gray-900">Single Text Analysis</h3>
              </div>
              <div className="card-body space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Language</label>
                  <select
                    value={selectedLanguage}
                    onChange={(e) => setSelectedLanguage(e.target.value)}
                    className="input"
                  >
                    <option value="auto">Auto-detect</option>
                    <option value="de">Deutsch</option>
                    <option value="en">English</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">AI Provider</label>
                  <select
                    value={selectedProvider}
                    onChange={(e) => setSelectedProvider(e.target.value)}
                    className="input"
                  >
                    <option value="local">Local Python NLP</option>
                    <option value="openai">OpenAI GPT</option>
                    <option value="huggingface">HuggingFace</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Text to Analyze</label>
                  <textarea
                    rows={6}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Enter text to analyze..."
                    className="input"
                  />
                </div>

                <button
                  onClick={handleAnalyze}
                  disabled={analyzeMutation.isLoading || !text.trim()}
                  className="btn btn-primary"
                >
                  {analyzeMutation.isLoading ? (
                    <LoadingSpinner size="sm" className="mr-2" />
                  ) : (
                    <Brain className="h-4 w-4 mr-2" />
                  )}
                  {analyzeMutation.isLoading ? 'Analyzing...' : 'Analyze Text'}
                </button>
              </div>
            </div>

            {renderAnalysisResults()}
          </>
        )}

        {/* Provider Comparison Tab */}
        {activeTab === 'compare' && (
          <>
            <div className="card">
              <div className="card-header">
                <h3 className="text-lg font-medium text-gray-900">Provider Comparison</h3>
              </div>
              <div className="card-body space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Text to Compare</label>
                  <textarea
                    rows={6}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Enter text to compare across providers..."
                    className="input"
                  />
                </div>

                <button
                  onClick={handleCompare}
                  disabled={compareMutation.isLoading || !text.trim()}
                  className="btn btn-primary"
                >
                  {compareMutation.isLoading ? (
                    <LoadingSpinner size="sm" className="mr-2" />
                  ) : (
                    <GitCompare className="h-4 w-4 mr-2" />
                  )}
                  {compareMutation.isLoading ? 'Comparing...' : 'Compare Providers'}
                </button>
              </div>
            </div>

            {renderComparisonResults()}
          </>
        )}

        {/* Batch Analysis Tab */}
        {activeTab === 'batch' && (
          <>
            <div className="card">
              <div className="card-header">
                <h3 className="text-lg font-medium text-gray-900">Batch Analysis</h3>
              </div>
              <div className="card-body space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">AI Provider</label>
                  <select
                    value={selectedProvider}
                    onChange={(e) => setSelectedProvider(e.target.value)}
                    className="input"
                  >
                    <option value="local">Local Python NLP</option>
                    <option value="openai">OpenAI GPT</option>
                    <option value="huggingface">HuggingFace</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Texts to Analyze (one per line, max 10)
                  </label>
                  <textarea
                    rows={8}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Enter multiple texts, one per line..."
                    className="input"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Each line will be analyzed separately. Maximum 10 texts allowed.
                  </p>
                </div>

                <button
                  onClick={handleBatchAnalysis}
                  disabled={batchMutation.isLoading || !text.trim()}
                  className="btn btn-primary"
                >
                  {batchMutation.isLoading ? (
                    <LoadingSpinner size="sm" className="mr-2" />
                  ) : (
                    <FileText className="h-4 w-4 mr-2" />
                  )}
                  {batchMutation.isLoading ? 'Processing...' : 'Analyze Batch'}
                </button>
              </div>
            </div>

            {renderBatchResults()}
          </>
        )}
      </div>
    </div>
  );
};

export default Analysis;
