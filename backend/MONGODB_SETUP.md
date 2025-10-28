# MongoDB Setup Guide for SignPlay

## Installation

### Option 1: Local MongoDB Installation

#### macOS (using Homebrew)
\`\`\`bash
brew tap mongodb/brew
brew install mongodb-community
brew services start mongodb-community
\`\`\`

#### Windows
1. Download MongoDB Community Edition from https://www.mongodb.com/try/download/community
2. Run the installer and follow the setup wizard
3. MongoDB will be installed as a Windows Service and start automatically

#### Linux (Ubuntu/Debian)
\`\`\`bash
sudo apt-get install -y mongodb
sudo systemctl start mongodb
sudo systemctl enable mongodb
\`\`\`

### Option 2: MongoDB Atlas (Cloud)

1. Go to https://www.mongodb.com/cloud/atlas
2. Create a free account
3. Create a new cluster
4. Get your connection string
5. Add the connection string to your `.env` file:
   \`\`\`
   MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/signplay
   \`\`\`

## Configuration

### Local Development

Update your `.env` file:
\`\`\`
MONGODB_URI=mongodb://localhost:27017/signplay
PORT=5000
NODE_ENV=development
JWT_SECRET=your-secret-key-change-in-production
\`\`\`

### Production (MongoDB Atlas)

\`\`\`
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/signplay?retryWrites=true&w=majority
PORT=5000
NODE_ENV=production
JWT_SECRET=your-production-secret-key
\`\`\`

## Verify Connection

Run the backend server:
\`\`\`bash
cd backend
npm install
npm start
\`\`\`

You should see: `Connected to MongoDB`

## Database Collections

The following collections will be automatically created:

- **users** - User accounts and authentication
- **gesturesamples** - Gesture training data
- **sessions** - Game session records
- **gameresults** - Individual game results

## Backup and Restore

### Local MongoDB Backup
\`\`\`bash
mongodump --db signplay --out ./backup
\`\`\`

### Local MongoDB Restore
\`\`\`bash
mongorestore --db signplay ./backup/signplay
\`\`\`

### MongoDB Atlas Backup
Use the Atlas UI to configure automated backups in your cluster settings.
