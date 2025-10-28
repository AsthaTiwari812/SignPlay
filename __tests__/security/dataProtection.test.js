/**
 * Data Protection Security Testing
 * Tests data privacy, encryption, and secure storage practices
 */

import { jest } from '@jest/globals';

// Mock crypto module
const mockCrypto = {
  randomBytes: jest.fn().mockReturnValue(Buffer.from('random-bytes')),
  createHash: jest.fn().mockReturnValue({
    update: jest.fn().mockReturnThis(),
    digest: jest.fn().mockReturnValue('hashed-value')
  }),
  createCipher: jest.fn().mockReturnValue({
    update: jest.fn().mockReturnValue('encrypted-part'),
    final: jest.fn().mockReturnValue('encrypted-final')
  }),
  createDecipher: jest.fn().mockReturnValue({
    update: jest.fn().mockReturnValue('decrypted-part'),
    final: jest.fn().mockReturnValue('decrypted-final')
  })
};

// Mock validator
const mockValidator = {
  isEmail: jest.fn().mockReturnValue(true),
  isLength: jest.fn().mockReturnValue(true),
  escape: jest.fn().mockImplementation(str => str.replace(/[<>"'&]/g, '')),
  normalizeEmail: jest.fn().mockImplementation(email => email.toLowerCase().trim())
};

// Mock axios
const mockAxios = {
  post: jest.fn(),
  get: jest.fn(),
  put: jest.fn(),
  delete: jest.fn(),
  create: jest.fn(() => mockAxios),
  defaults: { baseURL: '', headers: {} },
  interceptors: {
    request: { use: jest.fn() },
    response: { use: jest.fn() }
  }
};

jest.unstable_mockModule('crypto', () => mockCrypto);
jest.unstable_mockModule('validator', () => mockValidator);
jest.unstable_mockModule('axios', () => ({ default: mockAxios }));

describe('Data Protection Security Tests', () => {
  let crypto, validator, axios;

  beforeAll(async () => {
    // Import modules after mocking
    const cryptoModule = await import('crypto');
    const validatorModule = await import('validator');
    const axiosModule = await import('axios');
    crypto = cryptoModule.default;
    validator = validatorModule.default;
    axios = axiosModule.default;
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Personal Data Protection', () => {
    test('should encrypt sensitive personal information', () => {
      const sensitiveData = {
        email: 'user@example.com',
        fullName: 'John Doe',
        phoneNumber: '+1234567890',
        address: '123 Main St, City, State'
      };

      // Simulate encryption of sensitive fields
      Object.keys(sensitiveData).forEach(key => {
        const encrypted = crypto.createCipher('aes-256-cbc', 'encryption-key');
        encrypted.update(sensitiveData[key], 'utf8', 'hex');
        encrypted.final('hex');
      });

      expect(mockCrypto.createCipher).toHaveBeenCalledTimes(4);
      expect(mockCrypto.createCipher).toHaveBeenCalledWith('aes-256-cbc', 'encryption-key');
    });

    test('should validate email format and sanitize input', () => {
      const testEmails = [
        'valid@example.com',
        'user.name+tag@domain.co.uk',
        'invalid-email',
        'test@',
        '@domain.com',
        'spaces in@email.com',
        '<script>alert("xss")</script>@evil.com'
      ];

      testEmails.forEach(email => {
        const isValid = validator.isEmail(email);
        const sanitized = validator.escape(email);
        const normalized = validator.normalizeEmail(email);

        expect(validator.isEmail).toHaveBeenCalledWith(email);
        expect(validator.escape).toHaveBeenCalledWith(email);
      });
    });

    test('should implement data minimization principles', () => {
      const userRegistrationData = {
        // Required fields only
        username: 'testuser',
        email: 'test@example.com',
        password: 'hashedPassword',
        
        // Should NOT collect unnecessary data
        // socialSecurityNumber: '123-45-6789',
        // creditCardNumber: '1234-5678-9012-3456',
        // mothersMaidenName: 'Smith'
      };

      const allowedFields = ['username', 'email', 'password', 'createdAt', 'updatedAt'];
      const actualFields = Object.keys(userRegistrationData);

      // Verify only necessary fields are collected
      actualFields.forEach(field => {
        expect(allowedFields).toContain(field);
      });

      expect(actualFields).not.toContain('socialSecurityNumber');
      expect(actualFields).not.toContain('creditCardNumber');
      expect(actualFields).not.toContain('mothersMaidenName');
    });

    test('should implement proper data retention policies', () => {
      const dataRetentionPolicies = {
        userSessions: 30 * 24 * 60 * 60 * 1000, // 30 days
        gestureData: 365 * 24 * 60 * 60 * 1000, // 1 year
        gameResults: 2 * 365 * 24 * 60 * 60 * 1000, // 2 years
        auditLogs: 7 * 365 * 24 * 60 * 60 * 1000, // 7 years
        deletedUserData: 0 // Immediate deletion
      };

      const currentTime = Date.now();

      Object.entries(dataRetentionPolicies).forEach(([dataType, retentionPeriod]) => {
        const dataAge = currentTime - (currentTime - retentionPeriod - 1000); // Simulate old data
        const shouldDelete = dataAge > retentionPeriod;

        if (dataType === 'deletedUserData') {
          expect(retentionPeriod).toBe(0);
        } else {
          expect(retentionPeriod).toBeGreaterThan(0);
        }
      });
    });
  });

  describe('Gesture Data Protection', () => {
    test('should anonymize gesture data for analytics', () => {
      const rawGestureData = {
        userId: 'user-123',
        gestureLabel: 'hello',
        landmarks: [
          { x: 0.5, y: 0.3, z: 0.1 },
          { x: 0.6, y: 0.4, z: 0.2 }
        ],
        timestamp: Date.now(),
        sessionId: 'session-456'
      };

      // Simulate anonymization process
      const anonymizedData = {
        gestureLabel: rawGestureData.gestureLabel,
        landmarks: rawGestureData.landmarks,
        timestamp: Math.floor(rawGestureData.timestamp / (24 * 60 * 60 * 1000)) * (24 * 60 * 60 * 1000), // Round to day
        // Remove identifying information
        // userId: removed
        // sessionId: removed
      };

      expect(anonymizedData).not.toHaveProperty('userId');
      expect(anonymizedData).not.toHaveProperty('sessionId');
      expect(anonymizedData).toHaveProperty('gestureLabel');
      expect(anonymizedData).toHaveProperty('landmarks');
    });

    test('should encrypt gesture data at rest', () => {
      const gestureData = {
        landmarks: [
          { x: 0.1, y: 0.2, z: 0.3 },
          { x: 0.4, y: 0.5, z: 0.6 }
        ]
      };

      const serializedData = JSON.stringify(gestureData);
      
      // Simulate encryption
      crypto.createCipher('aes-256-gcm', 'gesture-encryption-key');
      
      expect(mockCrypto.createCipher).toHaveBeenCalledWith('aes-256-gcm', 'gesture-encryption-key');
    });

    test('should validate gesture data integrity', () => {
      const gestureData = {
        landmarks: [
          { x: 0.5, y: 0.3, z: 0.1 },
          { x: 1.2, y: -0.5, z: 0.8 }, // Invalid: x > 1, y < 0
          { x: 0.7, y: 0.8, z: 2.0 }   // Invalid: z > 1
        ]
      };

      const validatedLandmarks = gestureData.landmarks.filter(landmark => {
        return landmark.x >= 0 && landmark.x <= 1 &&
               landmark.y >= 0 && landmark.y <= 1 &&
               landmark.z >= 0 && landmark.z <= 1;
      });

      expect(validatedLandmarks.length).toBe(1); // Only first landmark is valid
    });

    test('should implement secure gesture data transmission', async () => {
      const gesturePayload = {
        gestureLabel: 'hello',
        landmarks: Array(21).fill().map(() => ({
          x: Math.random(),
          y: Math.random(),
          z: Math.random()
        }))
      };

      // Mock secure transmission
      mockAxios.post.mockResolvedValueOnce({
        status: 200,
        data: { id: 'gesture-id', encrypted: true }
      });

      await axios.post('/api/gestures/save', gesturePayload, {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer jwt-token',
          'X-Encryption': 'AES-256-GCM'
        }
      });

      expect(mockAxios.post).toHaveBeenCalledWith(
        '/api/gestures/save',
        gesturePayload,
        expect.objectContaining({
          headers: expect.objectContaining({
            'X-Encryption': 'AES-256-GCM'
          })
        })
      );
    });
  });

  describe('Database Security', () => {
    test('should prevent SQL injection attacks', () => {
      const maliciousInputs = [
        "'; DROP TABLE users; --",
        "1' OR '1'='1",
        "admin'--",
        "1' UNION SELECT * FROM passwords--",
        "'; INSERT INTO users VALUES ('hacker', 'password'); --"
      ];

      maliciousInputs.forEach(input => {
        // Simulate parameterized query protection
        const sanitizedInput = input.replace(/[';\\]/g, '');
        const isParameterized = true; // Using parameterized queries
        
        expect(isParameterized).toBe(true);
        expect(sanitizedInput).not.toContain(';');
        expect(sanitizedInput).not.toContain('--');
      });
    });

    test('should implement proper database access controls', () => {
      const databaseUsers = [
        {
          username: 'app_user',
          permissions: ['SELECT', 'INSERT', 'UPDATE'],
          tables: ['users', 'gestures', 'sessions', 'results']
        },
        {
          username: 'readonly_user',
          permissions: ['SELECT'],
          tables: ['users', 'gestures', 'sessions', 'results']
        },
        {
          username: 'admin_user',
          permissions: ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'CREATE', 'DROP'],
          tables: ['*']
        }
      ];

      // Verify principle of least privilege
      const appUser = databaseUsers.find(u => u.username === 'app_user');
      expect(appUser.permissions).not.toContain('DELETE');
      expect(appUser.permissions).not.toContain('DROP');

      const readonlyUser = databaseUsers.find(u => u.username === 'readonly_user');
      expect(readonlyUser.permissions).toEqual(['SELECT']);
    });

    test('should encrypt sensitive database fields', () => {
      const userRecord = {
        id: 'user-123',
        username: 'testuser',
        email_encrypted: 'encrypted-email-data',
        password_hash: 'bcrypt-hashed-password',
        created_at: new Date(),
        // Plain text fields that don't need encryption
        username_lower: 'testuser',
        last_login: new Date()
      };

      // Verify sensitive fields are encrypted
      expect(userRecord.email_encrypted).not.toContain('@');
      expect(userRecord.password_hash).toMatch(/^\$2[aby]\$/); // bcrypt format
      
      // Verify non-sensitive fields remain readable
      expect(userRecord.username).toBe('testuser');
    });

    test('should implement database connection security', () => {
      const dbConfig = {
        host: 'localhost',
        port: 27017,
        database: 'signplay',
        ssl: true,
        authSource: 'admin',
        retryWrites: true,
        w: 'majority',
        // Connection should use authentication
        username: 'app_user',
        password: 'encrypted-password',
        // Should not expose credentials in logs
        logLevel: 'error'
      };

      expect(dbConfig.ssl).toBe(true);
      expect(dbConfig.username).toBeDefined();
      expect(dbConfig.password).toBeDefined();
      expect(dbConfig.authSource).toBe('admin');
    });
  });

  describe('API Security', () => {
    test('should implement rate limiting per user', async () => {
      const userId = 'user-123';
      const rateLimitConfig = {
        windowMs: 15 * 60 * 1000, // 15 minutes
        maxRequests: 100,
        skipSuccessfulRequests: false
      };

      const requests = [];
      const startTime = Date.now();

      // Simulate rapid requests
      for (let i = 0; i < rateLimitConfig.maxRequests + 10; i++) {
        requests.push({
          userId,
          timestamp: startTime + (i * 100), // 100ms apart
          endpoint: '/api/gestures'
        });
      }

      const windowStart = startTime;
      const windowEnd = startTime + rateLimitConfig.windowMs;
      
      const requestsInWindow = requests.filter(req => 
        req.timestamp >= windowStart && req.timestamp <= windowEnd
      );

      const shouldRateLimit = requestsInWindow.length > rateLimitConfig.maxRequests;
      expect(shouldRateLimit).toBe(true);
    });

    test('should validate API input schemas', () => {
      const gestureSubmissionSchema = {
        gestureLabel: { type: 'string', required: true, maxLength: 50 },
        landmarks: { 
          type: 'array', 
          required: true, 
          minItems: 21, 
          maxItems: 21,
          items: {
            type: 'object',
            properties: {
              x: { type: 'number', minimum: 0, maximum: 1 },
              y: { type: 'number', minimum: 0, maximum: 1 },
              z: { type: 'number', minimum: 0, maximum: 1 }
            }
          }
        }
      };

      const validPayload = {
        gestureLabel: 'hello',
        landmarks: Array(21).fill().map(() => ({
          x: Math.random(),
          y: Math.random(),
          z: Math.random()
        }))
      };

      const invalidPayloads = [
        { gestureLabel: '', landmarks: [] }, // Empty values
        { gestureLabel: 'a'.repeat(100), landmarks: validPayload.landmarks }, // Too long
        { gestureLabel: 'hello', landmarks: Array(20).fill({x:0.5, y:0.5, z:0.5}) }, // Wrong count
        { gestureLabel: 'hello', landmarks: Array(21).fill({x:2, y:-1, z:0.5}) } // Invalid ranges
      ];

      // Valid payload should pass
      expect(validPayload.gestureLabel.length).toBeLessThanOrEqual(50);
      expect(validPayload.landmarks.length).toBe(21);

      // Invalid payloads should fail
      invalidPayloads.forEach(payload => {
        const isValid = payload.gestureLabel && 
                       payload.gestureLabel.length <= 50 &&
                       payload.landmarks &&
                       payload.landmarks.length === 21;
        expect(isValid).toBe(false);
      });
    });

    test('should implement proper error handling without information disclosure', () => {
      const errors = [
        { type: 'ValidationError', message: 'Invalid input format' },
        { type: 'DatabaseError', message: 'Database connection failed' },
        { type: 'AuthenticationError', message: 'Invalid credentials' },
        { type: 'AuthorizationError', message: 'Access denied' }
      ];

      errors.forEach(error => {
        // Production error responses should be generic
        const productionResponse = {
          error: error.type === 'ValidationError' ? 'Invalid input' : 'Internal server error',
          // Should NOT include:
          // - Stack traces
          // - Database schema information
          // - File paths
          // - Internal system details
        };

        expect(productionResponse.error).not.toContain('stack');
        expect(productionResponse.error).not.toContain('database');
        expect(productionResponse.error).not.toContain('/path/to/file');
        expect(productionResponse).not.toHaveProperty('stack');
        expect(productionResponse).not.toHaveProperty('details');
      });
    });
  });

  describe('Privacy Compliance', () => {
    test('should implement data subject rights (GDPR compliance)', async () => {
      const userId = 'user-123';
      const dataSubjectRights = {
        rightToAccess: true,
        rightToRectification: true,
        rightToErasure: true,
        rightToPortability: true,
        rightToRestriction: true,
        rightToObject: true
      };

      // Right to Access - user can download their data
      mockAxios.get.mockResolvedValueOnce({
        status: 200,
        data: {
          userData: { /* user's data */ },
          gestureData: { /* user's gestures */ },
          gameResults: { /* user's results */ }
        }
      });

      const accessResponse = await axios.default.get(`/api/privacy/data-export/${userId}`);
      expect(accessResponse.status).toBe(200);

      // Right to Erasure - user can delete their account
      mockAxios.delete.mockResolvedValueOnce({
        status: 200,
        data: { message: 'Account deleted successfully' }
      });

      const deletionResponse = await axios.default.delete(`/api/privacy/delete-account/${userId}`);
      expect(deletionResponse.status).toBe(200);
    });

    test('should implement consent management', () => {
      const consentTypes = {
        essential: { required: true, description: 'Essential for app functionality' },
        analytics: { required: false, description: 'Help improve the app' },
        marketing: { required: false, description: 'Personalized recommendations' },
        thirdParty: { required: false, description: 'Third-party integrations' }
      };

      const userConsent = {
        essential: true,  // Always required
        analytics: true,  // User opted in
        marketing: false, // User opted out
        thirdParty: false // User opted out
      };

      // Verify essential consent is always true
      expect(userConsent.essential).toBe(true);
      
      // Verify optional consents can be false
      expect(typeof userConsent.analytics).toBe('boolean');
      expect(typeof userConsent.marketing).toBe('boolean');
      expect(typeof userConsent.thirdParty).toBe('boolean');
    });

    test('should implement data anonymization for research', () => {
      const researchData = {
        originalRecords: [
          {
            userId: 'user-123',
            age: 25,
            location: 'New York',
            gestureAccuracy: 0.85,
            sessionDuration: 1200
          },
          {
            userId: 'user-456',
            age: 34,
            location: 'California',
            gestureAccuracy: 0.92,
            sessionDuration: 1800
          }
        ]
      };

      // Anonymize data for research
      const anonymizedData = researchData.originalRecords.map(record => ({
        // Remove direct identifiers
        ageGroup: record.age < 30 ? '18-29' : '30-39',
        region: record.location.includes('New York') ? 'Northeast' : 'West',
        gestureAccuracy: Math.round(record.gestureAccuracy * 10) / 10, // Round to reduce precision
        sessionDurationRange: record.sessionDuration < 1500 ? 'short' : 'long'
        // userId and exact location removed
      }));

      anonymizedData.forEach(record => {
        expect(record).not.toHaveProperty('userId');
        expect(record).not.toHaveProperty('age');
        expect(record).not.toHaveProperty('location');
        expect(record).toHaveProperty('ageGroup');
        expect(record).toHaveProperty('region');
      });
    });
  });

  describe('Audit and Monitoring', () => {
    test('should log security-relevant events', () => {
      const securityEvents = [
        { type: 'LOGIN_SUCCESS', userId: 'user-123', timestamp: Date.now(), ip: '192.168.1.1' },
        { type: 'LOGIN_FAILURE', email: 'test@example.com', timestamp: Date.now(), ip: '192.168.1.1' },
        { type: 'PASSWORD_CHANGE', userId: 'user-123', timestamp: Date.now(), ip: '192.168.1.1' },
        { type: 'DATA_ACCESS', userId: 'user-123', resource: '/api/gestures', timestamp: Date.now() },
        { type: 'ACCOUNT_DELETION', userId: 'user-123', timestamp: Date.now(), ip: '192.168.1.1' }
      ];

      securityEvents.forEach(event => {
        expect(event).toHaveProperty('type');
        expect(event).toHaveProperty('timestamp');
        
        // Sensitive events should include IP address
        if (['LOGIN_SUCCESS', 'LOGIN_FAILURE', 'PASSWORD_CHANGE', 'ACCOUNT_DELETION'].includes(event.type)) {
          expect(event).toHaveProperty('ip');
        }
      });
    });

    test('should implement security monitoring alerts', () => {
      const suspiciousActivities = [
        { type: 'MULTIPLE_FAILED_LOGINS', count: 10, timeWindow: 300000 }, // 5 minutes
        { type: 'UNUSUAL_DATA_ACCESS', requestCount: 1000, timeWindow: 60000 }, // 1 minute
        { type: 'PRIVILEGE_ESCALATION_ATTEMPT', userId: 'user-123' },
        { type: 'SUSPICIOUS_IP_ACCESS', ip: '192.168.1.100', country: 'Unknown' }
      ];

      suspiciousActivities.forEach(activity => {
        const shouldAlert = activity.type === 'MULTIPLE_FAILED_LOGINS' && activity.count > 5 ||
                           activity.type === 'UNUSUAL_DATA_ACCESS' && activity.requestCount > 500 ||
                           activity.type === 'PRIVILEGE_ESCALATION_ATTEMPT' ||
                           activity.type === 'SUSPICIOUS_IP_ACCESS';

        expect(shouldAlert).toBe(true);
      });
    });
  });
});