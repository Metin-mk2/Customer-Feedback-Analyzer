import axios from 'axios';

// Create axios instance
export const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:3001',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor
api.interceptors.request.use(
  (config) => {
    // Add loading state if needed
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor
api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    // Handle common errors
    if (error.response?.status === 401) {
      // Unauthorized - clear token and redirect to login
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    
    if (error.response?.status === 403) {
      // Forbidden - user doesn't have permission
      console.error('Access denied:', error.response.data);
    }
    
    if (error.response?.status >= 500) {
      // Server error
      console.error('Server error:', error.response.data);
    }
    
    return Promise.reject(error);
  }
);

// API endpoints
export const endpoints = {
  // Auth
  auth: {
    login: '/api/auth/login',
    register: '/api/auth/register',
    profile: '/api/auth/profile',
    changePassword: '/api/auth/change-password',
  },
  
  // Feedback
  feedback: {
    list: '/api/feedback',
    create: '/api/feedback',
    get: (id) => `/api/feedback/${id}`,
    update: (id) => `/api/feedback/${id}`,
    delete: (id) => `/api/feedback/${id}`,
    reanalyze: (id) => `/api/feedback/${id}/reanalyze`,
  },
  
  // Analysis
  analysis: {
    analyze: '/api/analysis/analyze',
    batch: '/api/analysis/batch',
    compare: '/api/analysis/compare',
    providers: '/api/analysis/providers',
  },
  
  // Dashboard
  dashboard: {
    overview: '/api/dashboard/overview',
    trends: '/api/dashboard/trends',
    topics: '/api/dashboard/topics',
    insights: '/api/dashboard/insights',
  },
  
  // Health check
  health: '/health',
};

// Helper functions for common API operations
export const apiHelpers = {
  // Get feedback with filters
  getFeedback: async (filters = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params.append(key, value);
      }
    });
    
    const response = await api.get(`${endpoints.feedback.list}?${params}`);
    return response.data;
  },
  
  // Create feedback
  createFeedback: async (feedbackData) => {
    const response = await api.post(endpoints.feedback.create, feedbackData);
    return response.data;
  },
  
  // Get dashboard overview
  getDashboardOverview: async () => {
    const response = await api.get(endpoints.dashboard.overview);
    return response.data;
  },
  
  // Get trends data
  getTrends: async (period = '30d', groupBy = 'day') => {
    const response = await api.get(`${endpoints.dashboard.trends}?period=${period}&groupBy=${groupBy}`);
    return response.data;
  },
  
  // Get topics analysis
  getTopics: async (limit = 10) => {
    const response = await api.get(`${endpoints.dashboard.topics}?limit=${limit}`);
    return response.data;
  },
  
  // Get insights
  getInsights: async () => {
    const response = await api.get(endpoints.dashboard.insights);
    return response.data;
  },
  
  // Analyze text (accepts full payload object)
  analyzeText: async (payload) => {
    const response = await api.post(endpoints.analysis.analyze, payload);
    return response.data;
  },
  
  // Batch analysis (accepts full payload object)
  batchAnalysis: async (payload) => {
    const response = await api.post(endpoints.analysis.batch, payload);
    return response.data;
  },
  
  // Compare providers
  compareProviders: async (text) => {
    const response = await api.post(endpoints.analysis.compare, { text });
    return response.data;
  },
  
  // Get provider status
  getProviderStatus: async () => {
    const response = await api.get(endpoints.analysis.providers);
    return response.data;
  },
};

export default api;
