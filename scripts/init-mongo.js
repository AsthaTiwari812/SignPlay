// MongoDB initialization script for SignPlay database

// Switch to the signplay database
db = db.getSiblingDB('signplay');

// Create collections with validation
db.createCollection('users', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['username', 'email', 'password'],
      properties: {
        username: {
          bsonType: 'string',
          description: 'Username must be a string and is required'
        },
        email: {
          bsonType: 'string',
          pattern: '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$',
          description: 'Email must be a valid email address'
        },
        password: {
          bsonType: 'string',
          minLength: 6,
          description: 'Password must be at least 6 characters'
        },
        createdAt: {
          bsonType: 'date',
          description: 'Creation timestamp'
        },
        updatedAt: {
          bsonType: 'date',
          description: 'Last update timestamp'
        }
      }
    }
  }
});

db.createCollection('gesturesamples', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['userId', 'gestureLabel', 'landmarks'],
      properties: {
        userId: {
          bsonType: 'objectId',
          description: 'User ID reference'
        },
        gestureLabel: {
          bsonType: 'string',
          description: 'Gesture label'
        },
        landmarks: {
          bsonType: 'array',
          description: 'Hand landmark data'
        }
      }
    }
  }
});

db.createCollection('sessions', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['userId'],
      properties: {
        userId: {
          bsonType: 'objectId',
          description: 'User ID reference'
        },
        accuracy: {
          bsonType: 'number',
          minimum: 0,
          maximum: 100,
          description: 'Accuracy percentage'
        },
        reactionTime: {
          bsonType: 'number',
          minimum: 0,
          description: 'Average reaction time in milliseconds'
        },
        steadiness: {
          bsonType: 'number',
          minimum: 0,
          maximum: 100,
          description: 'Steadiness score'
        },
        dexterityScore: {
          bsonType: 'number',
          minimum: 0,
          maximum: 100,
          description: 'Overall dexterity score'
        }
      }
    }
  }
});

db.createCollection('gameresults');

// Create indexes for better performance
db.users.createIndex({ 'username': 1 }, { unique: true });
db.users.createIndex({ 'email': 1 }, { unique: true });
db.users.createIndex({ 'createdAt': 1 });

db.gesturesamples.createIndex({ 'userId': 1 });
db.gesturesamples.createIndex({ 'gestureLabel': 1 });
db.gesturesamples.createIndex({ 'createdAt': 1 });

db.sessions.createIndex({ 'userId': 1 });
db.sessions.createIndex({ 'createdAt': 1 });

db.gameresults.createIndex({ 'sessionId': 1 });
db.gameresults.createIndex({ 'createdAt': 1 });

print('SignPlay database initialized successfully with collections and indexes');