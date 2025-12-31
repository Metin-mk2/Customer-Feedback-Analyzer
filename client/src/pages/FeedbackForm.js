import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useMutation, useQueryClient } from 'react-query';
import { apiHelpers } from '../services/api';
import { Send, Brain, Languages, Zap } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';
import toast from 'react-hot-toast';

const FeedbackForm = () => {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState(null);
  const [selectedLanguage, setSelectedLanguage] = useState('auto');
  const [selectedProvider, setSelectedProvider] = useState('local');
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm();

  // Mutation for creating feedback
  const createFeedbackMutation = useMutation(apiHelpers.createFeedback, {
    onSuccess: (data) => {
      toast.success('Feedback submitted successfully!');
      queryClient.invalidateQueries(['dashboard-overview']);
      queryClient.invalidateQueries(['dashboard-trends']);
      queryClient.invalidateQueries(['dashboard-topics']);
      queryClient.invalidateQueries(['dashboard-insights']);
      
      // Reset form and show results
      reset();
      setAnalysisResult(data);
      
      // Navigate to feedback list after a delay
      setTimeout(() => {
        navigate('/feedback');
      }, 3000);
    },
    onError: (error) => {
      const message = error.response?.data?.error || 'Failed to submit feedback';
      toast.error(message);
    },
  });

  // Function to analyze text without saving
  const analyzeText = async (text) => {
    setIsAnalyzing(true);
    try {
      const result = await apiHelpers.analyzeText({
        text,
        language: selectedLanguage,
        aiProvider: selectedProvider,
        categories: ['support', 'delivery', 'price', 'quality', 'product', 'service']
      });
      setAnalysisResult(result);
      toast.success('Analysis completed!');
    } catch (error) {
      const message = error.response?.data?.error || 'Analysis failed';
      toast.error(message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const onSubmit = async (data) => {
    const feedbackData = {
      originalText: data.feedbackText,
      language: selectedLanguage,
      aiProvider: selectedProvider,
      categories: ['support', 'delivery', 'price', 'quality', 'product', 'service']
    };

    createFeedbackMutation.mutate(feedbackData);
  };

  const handleAnalyzeOnly = async (data) => {
    await analyzeText(data.feedbackText);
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Submit New Feedback</h1>
        <p className="mt-2 text-sm text-gray-700">
          Enter customer feedback and let AI analyze sentiment, topics, and provide insights
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Feedback Form */}
        <div className="lg:col-span-2">
          <div className="card">
            <div className="card-header">
              <h3 className="text-lg font-medium text-gray-900">Feedback Input</h3>
            </div>
            <div className="card-body">
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                {/* Language Selection */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    <Languages className="inline h-4 w-4 mr-2" />
                    Language
                  </label>
                  <select
                    value={selectedLanguage}
                    onChange={(e) => setSelectedLanguage(e.target.value)}
                    className="input"
                  >
                    <option value="auto">Auto-detect</option>
                    <option value="de">Deutsch</option>
                    <option value="en">English</option>
                  </select>
                  <p className="mt-1 text-xs text-gray-500">
                    Select language or let AI auto-detect
                  </p>
                </div>

                {/* AI Provider Selection */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    <Brain className="inline h-4 w-4 mr-2" />
                    AI Provider
                  </label>
                  <select
                    value={selectedProvider}
                    onChange={(e) => setSelectedProvider(e.target.value)}
                    className="input"
                  >
                    <option value="local">Local Python NLP</option>
                    <option value="openai">OpenAI GPT</option>
                    <option value="huggingface">HuggingFace</option>
                  </select>
                  <p className="mt-1 text-xs text-gray-500">
                    Choose your preferred AI analysis provider
                  </p>
                </div>

                {/* Feedback Text */}
                <div>
                  <label htmlFor="feedbackText" className="block text-sm font-medium text-gray-700 mb-2">
                    Customer Feedback
                  </label>
                  <textarea
                    id="feedbackText"
                    rows={6}
                    className={`input ${errors.feedbackText ? 'input-error' : ''}`}
                    placeholder="Enter customer feedback here... (e.g., 'Der Support war sehr freundlich, aber die Lieferung zu langsam.')"
                    {...register('feedbackText', {
                      required: 'Feedback text is required',
                      minLength: {
                        value: 10,
                        message: 'Feedback must be at least 10 characters long',
                      },
                      maxLength: {
                        value: 2000,
                        message: 'Feedback cannot exceed 2000 characters',
                      },
                    })}
                  />
                  {errors.feedbackText && (
                    <p className="mt-1 text-sm text-danger-600">{errors.feedbackText.message}</p>
                  )}
                  <p className="mt-1 text-xs text-gray-500">
                    {errors.feedbackText ? 
                      `${errors.feedbackText.message}` : 
                      'Provide detailed feedback for better analysis'
                    }
                  </p>
                </div>

                {/* Action Buttons */}
                <div className="flex space-x-3">
                  <button
                    type="button"
                    onClick={handleSubmit(handleAnalyzeOnly)}
                    disabled={isAnalyzing}
                    className="btn btn-outline flex-1"
                  >
                    {isAnalyzing ? (
                      <LoadingSpinner size="sm" className="mr-2" />
                    ) : (
                      <Brain className="h-4 w-4 mr-2" />
                    )}
                    {isAnalyzing ? 'Analyzing...' : 'Analyze Only'}
                  </button>
                  
                  <button
                    type="submit"
                    disabled={createFeedbackMutation.isLoading}
                    className="btn btn-primary flex-1"
                  >
                    {createFeedbackMutation.isLoading ? (
                      <LoadingSpinner size="sm" className="mr-2" />
                    ) : (
                      <Send className="h-4 w-4 mr-2" />
                    )}
                    {createFeedbackMutation.isLoading ? 'Submitting...' : 'Submit & Save'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>

        {/* Analysis Results */}
        <div className="lg:col-span-1">
          <div className="card">
            <div className="card-header">
              <h3 className="text-lg font-medium text-gray-900">Analysis Results</h3>
            </div>
            <div className="card-body">
              {isAnalyzing ? (
                <div className="text-center py-8">
                  <LoadingSpinner size="lg" />
                  <p className="mt-4 text-sm text-gray-600">Analyzing feedback...</p>
                </div>
              ) : analysisResult ? (
                <div className="space-y-4">
                  {/* Sentiment */}
                  <div>
                    <h4 className="text-sm font-medium text-gray-700 mb-2">Sentiment</h4>
                    <div className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${getSentimentColor(analysisResult.analysis.sentiment)}`}>
                      <span className="mr-2">{getSentimentIcon(analysisResult.analysis.sentiment)}</span>
                      {analysisResult.analysis.sentiment.charAt(0).toUpperCase() + analysisResult.analysis.sentiment.slice(1)}
                    </div>
                  </div>

                  {/* Topics */}
                  <div>
                    <h4 className="text-sm font-medium text-gray-700 mb-2">Topics</h4>
                    <div className="flex flex-wrap gap-2">
                      {analysisResult.analysis.topics?.map((topic, index) => (
                        <span
                          key={index}
                          className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-primary-100 text-primary-800"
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
                      {analysisResult.analysis.keywords?.map((keyword, index) => (
                        <span
                          key={index}
                          className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-gray-100 text-gray-800"
                        >
                          {keyword}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Language */}
                  <div>
                    <h4 className="text-sm font-medium text-gray-700 mb-2">Detected Language</h4>
                    <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-blue-100 text-blue-800">
                      {analysisResult.analysis.language === 'de' ? 'Deutsch' : 'English'}
                    </span>
                  </div>

                  {/* AI Provider Info */}
                  <div>
                    <h4 className="text-sm font-medium text-gray-700 mb-2">AI Provider</h4>
                    <div className="text-xs text-gray-600">
                      {(() => {
                        const meta = analysisResult.analysis?.metadata || analysisResult.feedback?.analysisMetadata;
                        const provider = meta?.aiProvider || 'N/A';
                        const model = meta?.model || 'N/A';
                        const time = typeof meta?.processingTime === 'number' ? meta.processingTime : 'N/A';
                        const conf = typeof meta?.confidence === 'number' ? `${Math.round(meta.confidence * 100)}%` : 'N/A';
                        return (
                          <>
                            <p>Provider: {provider}</p>
                            <p>Model: {model}</p>
                            <p>Processing Time: {time}{time !== 'N/A' ? 'ms' : ''}</p>
                            <p>Confidence: {conf}</p>
                          </>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Success Message */}
                  {analysisResult.message && (
                    <div className="mt-4 p-3 bg-success-50 border border-success-200 rounded-md">
                      <p className="text-sm text-success-800">{analysisResult.message}</p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <Zap className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                  <p className="text-sm">Submit feedback to see AI analysis results</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FeedbackForm;


