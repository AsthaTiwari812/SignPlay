# Design Document

## Overview

SignPlay is a full-stack sign language learning platform that integrates real-time gesture recognition with gamified learning experiences. The system consists of a Next.js frontend, Express.js backend, MongoDB database, and machine learning components using MediaPipe and TensorFlow.js. The architecture follows a modern web application pattern with JWT-based authentication, RESTful APIs, and real-time gesture processing.

## Architecture

### High-Level Architecture

```mermaid
graph TB
    subgraph "Frontend Layer"
        A[Next.js App Router]
        B[React Components]
        C[Shadcn/UI Components]
        D[Auth Context]
    end
    
    subgraph "ML Processing Layer"
        E[MediaPipe Hands]
        F[TensorFlow.js Models]
        G[Camera API]
        H[Gesture Recognition]
    end
    
    subgraph "Backend Layer"
        I[Express.js Server]
        J[JWT Authentication]
        K[REST API Endpoints]
        L[Middleware]
    end
    
    subgraph "Data Layer"
        M[MongoDB Database]
        N[User Collection]
        O[Gesture Samples]
        P[Game Sessions]
        Q[Results]
    end
    
    A --> B
    B --> C
    B --> D
    B --> E
    E --> F
    F --> H
    G --> E
    
    D --> K
    K --> I
    I --> J
    I --> L
    L --> M
    
    M --> N
    M --> O
    M --> P
    M --> Q
```

### Technology Stack

- **Frontend**: Next.js 16.0.0 with React 19.2.0, TypeScript, Tailwind CSS
- **UI Components**: Shadcn/UI with Radix UI primitives
- **Backend**: Express.js with Node.js
- **Database**: MongoDB with Mongoose ODM
- **Authentication**: JWT tokens with bcryptjs password hashing
- **ML/AI**: MediaPipe Hands, TensorFlow.js
- **Charts**: Chart.js and Recharts for data visualization
- **Styling**: Tailwind CSS with CSS variables for theming

## Components and Interfaces

### Frontend Components

#### Core Application Structure
```typescript
// App Router Structure
app/
├── layout.tsx          // Root layout with providers
├── page.js            // Main application entry point
├── globals.css        // Global styles and CSS variables
└── api/               // API route handlers (if needed)

components/
├── ui/                // Shadcn/UI components
├── LoginPage.js       // Authentication interface
├── DashboardPage.js   // Main dashboard with navigation
├── GestureCaptureModule.js  // Camera and gesture capture
├── GamePage.js        // Interactive gameplay interface
├── ProgressPage.js    // Analytics and progress tracking
└── SettingsPage.js    // User profile and account management
```

#### Authentication Context
```typescript
interface AuthContextType {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (username: string, email: string, password: string) => Promise<void>
  logout: () => void
  updateProfile: (data: ProfileData) => Promise<void>
  deleteAccount: () => Promise<void>
}
```

#### Gesture Recognition Interface
```typescript
interface GestureData {
  landmarks: HandLandmark[]
  confidence: number
  timestamp: number
  gestureLabel?: string
}

interface HandLandmark {
  x: number
  y: number
  z: number
  visibility?: number
}
```

### Backend API Endpoints

#### Authentication Routes
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User authentication
- `GET /api/auth/profile` - Get user profile
- `PUT /api/auth/profile` - Update user profile
- `DELETE /api/auth/account` - Delete user account

#### Gesture Management Routes
- `POST /api/gestures/save` - Save gesture sample
- `GET /api/gestures` - Get user's gesture samples
- `DELETE /api/gestures/:id` - Delete gesture sample

#### Game Session Routes
- `POST /api/sessions/create` - Create new game session
- `PUT /api/sessions/:session_id` - Update session metrics
- `POST /api/results/save` - Save game result

#### Progress Tracking Routes
- `GET /api/progress` - Get user progress and statistics
- `GET /api/health` - Health check endpoint

### Database Models

#### User Model
```javascript
{
  _id: ObjectId,
  username: String (required, unique),
  email: String (required, unique, lowercase),
  password: String (required, hashed),
  createdAt: Date,
  updatedAt: Date
}
```

#### Gesture Sample Model
```javascript
{
  _id: ObjectId,
  userId: ObjectId (ref: User),
  gestureLabel: String,
  landmarks: Array of landmark objects,
  createdAt: Date,
  updatedAt: Date
}
```

#### Session Model
```javascript
{
  _id: ObjectId,
  userId: ObjectId (ref: User),
  accuracy: Number,
  reactionTime: Number,
  steadiness: Number,
  dexterityScore: Number,
  createdAt: Date,
  updatedAt: Date
}
```

#### Game Result Model
```javascript
{
  _id: ObjectId,
  sessionId: ObjectId (ref: Session),
  question: String,
  userAnswer: Number,
  correctAnswer: Number,
  isCorrect: Boolean,
  responseTime: Number,
  createdAt: Date,
  updatedAt: Date
}
```

## Data Models

### Gesture Recognition Pipeline

```mermaid
sequenceDiagram
    participant U as User
    participant C as Camera
    participant MP as MediaPipe
    participant TF as TensorFlow.js
    participant API as Backend API
    
    U->>C: Start gesture capture
    C->>MP: Video stream
    MP->>MP: Detect hand landmarks
    MP->>TF: Normalized landmark data
    TF->>TF: Classify gesture
    TF->>U: Real-time feedback
    U->>API: Save gesture sample
    API->>API: Store in database
```

### Authentication Flow

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant A as Auth Context
    participant API as Backend
    participant DB as Database
    
    U->>F: Login credentials
    F->>A: login(email, password)
    A->>API: POST /api/auth/login
    API->>DB: Validate user
    DB->>API: User data
    API->>A: JWT token + user data
    A->>F: Update auth state
    F->>U: Redirect to dashboard
```

### Game Session Flow

```mermaid
stateDiagram-v2
    [*] --> SessionStart
    SessionStart --> GesturePrompt: Create session
    GesturePrompt --> GestureCapture: Show challenge
    GestureCapture --> GestureRecognition: User performs gesture
    GestureRecognition --> ResultEvaluation: ML classification
    ResultEvaluation --> GesturePrompt: Next challenge
    ResultEvaluation --> SessionEnd: All challenges complete
    SessionEnd --> MetricsCalculation: Calculate scores
    MetricsCalculation --> [*]: Save results
```

## Error Handling

### Frontend Error Handling

#### API Error Handling
```typescript
class APIError extends Error {
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

const handleAPIError = (error: APIError) => {
  switch (error.status) {
    case 401:
      // Redirect to login
      break
    case 403:
      // Show unauthorized message
      break
    case 500:
      // Show server error message
      break
    default:
      // Show generic error message
  }
}
```

#### Camera Access Error Handling
```typescript
const handleCameraError = (error: MediaStreamError) => {
  switch (error.name) {
    case 'NotAllowedError':
      return 'Camera access denied. Please allow camera permissions.'
    case 'NotFoundError':
      return 'No camera found. Please connect a camera device.'
    case 'NotReadableError':
      return 'Camera is being used by another application.'
    default:
      return 'Camera access error. Please try again.'
  }
}
```

### Backend Error Handling

#### Global Error Middleware
```javascript
const errorHandler = (err, req, res, next) => {
  console.error(err.stack)
  
  if (err.name === 'ValidationError') {
    return res.status(400).json({ error: err.message })
  }
  
  if (err.name === 'MongoError' && err.code === 11000) {
    return res.status(400).json({ error: 'Duplicate entry' })
  }
  
  res.status(500).json({ error: 'Internal server error' })
}
```

#### Authentication Error Handling
```javascript
const authMiddleware = (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1]
    
    if (!token) {
      return res.status(401).json({ error: 'No token provided' })
    }
    
    const decoded = verifyToken(token)
    if (!decoded) {
      return res.status(401).json({ error: 'Invalid or expired token' })
    }
    
    req.userId = decoded.userId
    next()
  } catch (error) {
    res.status(401).json({ error: 'Authentication failed' })
  }
}
```

## Testing Strategy

### Frontend Testing

#### Component Testing
- **Unit Tests**: Test individual components with Jest and React Testing Library
- **Integration Tests**: Test component interactions and API calls
- **E2E Tests**: Test complete user workflows with Playwright or Cypress

#### Key Test Scenarios
```typescript
// Authentication flow tests
describe('Authentication', () => {
  test('should login with valid credentials')
  test('should show error with invalid credentials')
  test('should redirect to login when token expires')
})

// Gesture capture tests
describe('Gesture Capture', () => {
  test('should request camera permissions')
  test('should capture gesture landmarks')
  test('should save gesture samples')
})

// Game functionality tests
describe('Game Play', () => {
  test('should create game session')
  test('should recognize gestures correctly')
  test('should calculate scores accurately')
})
```

### Backend Testing

#### API Testing
- **Unit Tests**: Test individual route handlers and middleware
- **Integration Tests**: Test database operations and API endpoints
- **Load Tests**: Test performance under concurrent users

#### Key Test Scenarios
```javascript
// Authentication tests
describe('Auth API', () => {
  test('POST /api/auth/register should create new user')
  test('POST /api/auth/login should return JWT token')
  test('Protected routes should require valid token')
})

// Gesture API tests
describe('Gesture API', () => {
  test('POST /api/gestures/save should store gesture data')
  test('GET /api/gestures should return user gestures')
  test('DELETE /api/gestures/:id should remove gesture')
})

// Game session tests
describe('Game API', () => {
  test('POST /api/sessions/create should create session')
  test('POST /api/results/save should store game results')
  test('PUT /api/sessions/:id should update metrics')
})
```

### ML Model Testing

#### Gesture Recognition Testing
```typescript
describe('Gesture Recognition', () => {
  test('should detect hand landmarks accurately')
  test('should classify known gestures correctly')
  test('should handle multiple hands')
  test('should provide confidence scores')
})
```

### Performance Testing

#### Frontend Performance
- **Lighthouse Audits**: Performance, accessibility, SEO scores
- **Bundle Analysis**: Code splitting and optimization
- **Real-time Processing**: Camera feed and ML inference performance

#### Backend Performance
- **Load Testing**: Concurrent user handling
- **Database Performance**: Query optimization and indexing
- **Memory Usage**: Gesture data storage and processing

### Security Testing

#### Authentication Security
- **JWT Token Validation**: Proper token handling and expiration
- **Password Security**: Bcrypt hashing and validation
- **CORS Configuration**: Proper cross-origin request handling

#### Data Security
- **Input Validation**: Sanitize all user inputs
- **Rate Limiting**: Prevent API abuse
- **Data Privacy**: Secure gesture data storage and access