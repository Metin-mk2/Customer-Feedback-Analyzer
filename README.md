# Customer Feedback Analyzer

A full-stack web app for automated analysis of customer feedback with AI
support. The application uses modern web technologies and AI services to
identify sentiment, topics, and trends in customer feedback.

**Dashboard**: Interactive visualizations with Recharts

## 📋 Requirements

-   Node.js (v16 or higher)
-   MongoDB 
-   OpenAI API key (optional)
-   Hugging Face API key (optional)

### Starting the application

``` bash
# Start via Docker
docker-compose up --build
```

## Tech Stack

### Backend

-   **Runtime**: Node.js
-   **Framework**: Express.js
-   **Database**: MongoDB with Mongoose
-   **Authentication**: JWT + bcrypt
-   **AI Integration**: OpenAI API, Hugging Face models
-   **Validation**: express-validator
-   **Security**: Helmet, CORS

### Frontend

-   **Framework**: React 18
-   **Styling**: Tailwind CSS
-   **Charts**: Recharts
-   **State Management**: React Query
-   **Forms**: React Hook Form
-   **Icons**: Lucide React
-   **Routing**: React Router DOM

## Configuration

### AI Provider Setup

#### OpenAI

1.  Visit the OpenAI Platform
2.  Create an API key
3.  Add the key to the `.env` file

#### Hugging Face

1.  Visit Hugging Face
2.  Create an account and API token
3.  Add the token to the `.env` file

> NOTE: The Hugging Face and OpenAI integrations are under active
> development. At the moment, only the local variant works.

### Database Setup

The application automatically creates all required collections and
indexes on first startup.

## 📱 Usage

### 1. Registration / Login

-   Visit `http://localhost:3000/register`
-   Create an account or use the demo credentials

### 2. Enter feedback

-   Navigate to "New Feedback"
-   Enter customer feedback
-   The AI automatically analyzes sentiment and topics

### 3. View the dashboard

-   Overview of all metrics
-   Interactive charts and trends
-   AI-generated insights and recommendations

### 4. Manage feedback

-   List of all feedback entries
-   Filtering by sentiment, topics, and date
-   Admin features for advanced management

## API Endpoints

### Authentication

-   `POST /api/auth/register` -- Register a user
-   `POST /api/auth/login` -- Log in a user
-   `GET /api/auth/profile` -- Retrieve profile
-   `PUT /api/auth/profile` -- Update profile

### Feedback

-   `POST /api/feedback` -- Create new feedback
-   `GET /api/feedback` -- Retrieve feedback list
-   `GET /api/feedback/:id` -- Retrieve single feedback
-   `PUT /api/feedback/:id` -- Update feedback

### Analysis

-   `POST /api/analysis/analyze` -- Analyze a single text
-   `POST /api/analysis/batch` -- Batch analysis
-   `POST /api/analysis/compare` -- Compare providers

### Dashboard

-   `GET /api/dashboard/overview` -- Overview
-   `GET /api/dashboard/trends` -- Trends
-   `GET /api/dashboard/topics` -- Topic analysis
-   `GET /api/dashboard/insights` -- Insights

## Deployment

### Production build

``` bash
# Build frontend
cd client
npm run build

# Start backend
cd server
npm start
```

## Monitoring & Logging

-   **Logs**: Morgan for HTTP logging
-   **Error handling**: Centralized error middleware
-   **Health checks**: `/health` endpoint
-   **Performance**: Response time monitoring

## Security

-   **Authentication**: JWT with expiration times
-   **Password hashing**: bcrypt with salt
-   **Input validation**: express-validator
-   **CORS**: Configurable cross-origin policies
-   **Helmet**: Security headers
-   **Rate limiting**: Protection against DDoS

## Roadmap

-   [ ] Export functions (CSV/PDF)
-   [ ] Advanced AI models
-   [ ] Advanced reports
-   [ ] Team collaboration
-   [ ] API documentation (Swagger)

## Additional Resources

-   React Documentation
-   Express.js Documentation
-   MongoDB Documentation
-   Tailwind CSS Documentation
-   Recharts Documentation
