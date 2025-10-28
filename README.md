# SignPlay - Sign Language Learning Platform

A comprehensive sign language learning platform that combines gesture recognition technology with gamified learning experiences. Built with Next.js, Express.js, MediaPipe, and TensorFlow.js.

![SignPlay Demo](https://via.placeholder.com/800x400/4F46E5/FFFFFF?text=SignPlay+Demo)

## 🌟 Features

- **Real-time Gesture Recognition** - MediaPipe + TensorFlow.js powered hand tracking
- **Interactive Games** - Gamified learning with scoring and performance metrics
- **Progress Tracking** - Comprehensive analytics and trend analysis
- **User Management** - Secure authentication with JWT tokens
- **Responsive Design** - Mobile-friendly interface using Shadcn/UI
- **Production Ready** - Docker, monitoring, and deployment pipeline included

## 🚀 Quick Start

### Prerequisites

- Node.js (v18 or higher)
- MongoDB (local or Atlas)
- npm or yarn

### Installation

1. **Clone the repository**
   ```bash
   git clone <your-repo-url>
   cd signplay
   ```

2. **Install dependencies**
   ```bash
   npm run install:full
   ```

3. **Set up environment**
   ```bash
   npm run env:copy
   ```
   
   Edit `.env.local` with your MongoDB connection string and other settings.

4. **Start development servers**
   ```bash
   npm run dev
   ```

5. **Open your browser**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:5000

## 📖 Documentation

### Available Scripts

```bash
# Development
npm run dev              # Start both frontend & backend
npm run dev:frontend     # Frontend only (port 3000)
npm run dev:backend      # Backend only (port 5000)

# Building
npm run build           # Build both applications
npm run build:prod      # Optimized production build

# Testing
npm run test           # Run all tests
npm run test:suite     # Comprehensive test suite
npm run test:integration # Integration tests
npm run test:performance # Performance tests
npm run test:security   # Security tests

# Production
npm run start          # Start production build
npm run setup:prod     # Full production setup

# Docker
npm run docker:dev     # Development with Docker
npm run docker:prod    # Production with Docker

# Database
npm run db:seed        # Seed database with sample data
npm run db:migrate     # Run database migrations
npm run db:backup      # Backup database

# Health & Monitoring
npm run health:check   # Check application health
```

### Environment Variables

Create a `.env.local` file with the following variables:

```bash
# Database
MONGODB_URI=mongodb://localhost:27017/signplay

# Authentication
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
JWT_EXPIRES_IN=7d

# API Configuration
NEXT_PUBLIC_API_URL=http://localhost:5000/api
NEXT_PUBLIC_FRONTEND_URL=http://localhost:3000

# Application
NEXT_PUBLIC_APP_NAME=SignPlay
NEXT_PUBLIC_APP_VERSION=1.0.0
NODE_ENV=development
```

## 🏗️ Architecture

### Tech Stack

**Frontend:**
- Next.js 16 (React framework)
- Shadcn/UI (Component library)
- TailwindCSS (Styling)
- MediaPipe (Hand tracking)
- TensorFlow.js (ML inference)
- Chart.js/Recharts (Data visualization)

**Backend:**
- Express.js (Node.js framework)
- MongoDB (Database)
- JWT (Authentication)
- Helmet (Security)
- Rate limiting & CORS

**DevOps:**
- Docker & Docker Compose
- Nginx (Reverse proxy)
- Prometheus & Grafana (Monitoring)
- Jest (Testing)

### Project Structure

```
signplay/
├── app/                    # Next.js app directory
├── components/             # React components
├── utils/                  # Frontend utilities
├── styles/                 # CSS styles
├── backend/               # Express.js backend
│   ├── models/           # MongoDB models
│   ├── middleware/       # Express middleware
│   └── utils/           # Backend utilities
├── __tests__/            # Test files
├── config/               # Configuration files
├── scripts/              # Build and deployment scripts
├── monitoring/           # Prometheus & Grafana config
├── nginx/               # Nginx configuration
└── docker-compose.yml   # Docker services
```

## 🎮 Usage

### For Users

1. **Register/Login** - Create an account or sign in
2. **Capture Gestures** - Use your camera to record sign language gestures
3. **Play Games** - Test your skills with interactive challenges
4. **Track Progress** - View your improvement over time
5. **Manage Settings** - Customize your profile and preferences

### For Developers

1. **Development Mode**
   ```bash
   npm run dev
   ```

2. **Run Tests**
   ```bash
   npm run test:suite
   ```

3. **Build for Production**
   ```bash
   npm run build:prod
   ```

4. **Deploy with Docker**
   ```bash
   npm run docker:prod
   ```

## 🧪 Testing

The project includes comprehensive testing:

- **Unit Tests** - Component and function testing
- **Integration Tests** - API and workflow testing
- **Performance Tests** - Load and stress testing
- **Security Tests** - Authentication and data protection

Run all tests:
```bash
npm run test:suite
```

## 📊 Monitoring

Built-in monitoring and analytics:

- **Health Checks** - `/api/health`
- **Metrics** - `/api/metrics` (Prometheus format)
- **Analytics Dashboard** - Real-time user analytics
- **Performance Monitoring** - Response times and resource usage

## 🚢 Deployment

### Docker (Recommended)

```bash
# Production deployment
npm run docker:prod

# With monitoring stack
docker-compose -f docker-compose.prod.yml --profile monitoring up -d
```

### Manual Deployment

```bash
# Build and deploy
npm run setup:prod
npm run start
```

### Environment Setup

1. Update `.env.production` with production values
2. Set up MongoDB (Atlas recommended for production)
3. Configure SSL certificates (for HTTPS)
4. Set up monitoring (Prometheus/Grafana)

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- MediaPipe team for hand tracking technology
- TensorFlow.js team for ML inference capabilities
- Shadcn for the beautiful UI components
- Next.js team for the amazing React framework

## 📞 Support

If you have any questions or need help:

1. Check the [documentation](docs/)
2. Open an [issue](issues/)
3. Contact the development team

---

**Built with ❤️ for the sign language learning community**