/**
 * Security Testing Configuration
 * Defines security test parameters and compliance requirements
 */

export const SecurityConfig = {
  // Password Security Requirements
  passwordPolicy: {
    minLength: 8,
    requireUppercase: true,
    requireLowercase: true,
    requireNumbers: true,
    requireSpecialChars: true,
    maxAge: 90 * 24 * 60 * 60 * 1000, // 90 days
    preventReuse: 5, // Last 5 passwords
    lockoutThreshold: 5, // Failed attempts
    lockoutDuration: 15 * 60 * 1000 // 15 minutes
  },

  // JWT Token Configuration
  jwtSecurity: {
    algorithm: 'HS256',
    expiresIn: '1h',
    refreshExpiresIn: '7d',
    issuer: 'signplay-app',
    audience: 'signplay-users',
    minSecretLength: 32,
    blacklistExpiredTokens: true
  },

  // Rate Limiting Configuration
  rateLimiting: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: 100,
    maxLoginAttempts: 5,
    maxRegistrationAttempts: 3,
    maxGestureUploads: 50,
    skipSuccessfulRequests: false,
    standardHeaders: true,
    legacyHeaders: false
  },

  // Data Encryption Standards
  encryption: {
    algorithm: 'aes-256-gcm',
    keyLength: 32,
    ivLength: 16,
    tagLength: 16,
    saltRounds: 12, // bcrypt
    encryptPII: true,
    encryptGestureData: true
  },

  // Security Headers
  securityHeaders: {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'X-XSS-Protection': '1; mode=block',
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
    'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self' https:; font-src 'self' https:; object-src 'none'; media-src 'self'; frame-src 'none';",
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
    'Cross-Origin-Embedder-Policy': 'require-corp',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-origin'
  },

  // CORS Configuration
  corsPolicy: {
    origin: ['https://signplay.com', 'https://www.signplay.com'],
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    credentials: true,
    maxAge: 86400, // 24 hours
    preflightContinue: false,
    optionsSuccessStatus: 204
  },

  // Input Validation Rules
  inputValidation: {
    maxUsernameLength: 50,
    maxEmailLength: 254,
    maxPasswordLength: 128,
    maxGestureLabelLength: 50,
    maxLandmarkCount: 21,
    coordinateRange: { min: 0, max: 1 },
    sanitizeHtml: true,
    validateEmail: true,
    preventSqlInjection: true,
    preventXss: true
  },

  // Data Retention Policies
  dataRetention: {
    userSessions: 30 * 24 * 60 * 60 * 1000, // 30 days
    gestureData: 365 * 24 * 60 * 60 * 1000, // 1 year
    gameResults: 2 * 365 * 24 * 60 * 60 * 1000, // 2 years
    auditLogs: 7 * 365 * 24 * 60 * 60 * 1000, // 7 years
    deletedUserData: 0, // Immediate deletion
    backups: 30 * 24 * 60 * 60 * 1000 // 30 days
  },

  // Privacy Compliance (GDPR/CCPA)
  privacyCompliance: {
    dataMinimization: true,
    consentRequired: true,
    rightToAccess: true,
    rightToRectification: true,
    rightToErasure: true,
    rightToPortability: true,
    rightToRestriction: true,
    rightToObject: true,
    dataBreachNotification: 72 * 60 * 60 * 1000, // 72 hours
    privacyByDesign: true
  },

  // Audit and Monitoring
  auditConfig: {
    logSecurityEvents: true,
    logFailedLogins: true,
    logDataAccess: true,
    logPrivilegeChanges: true,
    logDataExports: true,
    logAccountDeletions: true,
    retentionPeriod: 7 * 365 * 24 * 60 * 60 * 1000, // 7 years
    alertThresholds: {
      failedLogins: 5,
      suspiciousActivity: 10,
      dataBreachAttempts: 1,
      privilegeEscalation: 1
    }
  },

  // Database Security
  databaseSecurity: {
    useSSL: true,
    encryptAtRest: true,
    encryptInTransit: true,
    parameterizedQueries: true,
    principleOfLeastPrivilege: true,
    regularBackups: true,
    accessLogging: true,
    connectionPooling: true,
    queryTimeout: 30000, // 30 seconds
    maxConnections: 100
  },

  // API Security
  apiSecurity: {
    requireAuthentication: true,
    validateInputs: true,
    sanitizeOutputs: true,
    implementRateLimit: true,
    logRequests: true,
    hideErrorDetails: true,
    validateContentType: true,
    maxRequestSize: '10mb',
    requestTimeout: 30000, // 30 seconds
    enableCors: true
  },

  // File Upload Security
  fileUploadSecurity: {
    maxFileSize: 5 * 1024 * 1024, // 5MB
    allowedMimeTypes: ['application/json', 'text/plain'],
    scanForMalware: true,
    quarantineUploads: true,
    validateFileHeaders: true,
    preventPathTraversal: true,
    randomizeFilenames: true,
    isolateUploads: true
  },

  // Session Security
  sessionSecurity: {
    httpOnly: true,
    secure: true,
    sameSite: 'strict',
    maxAge: 30 * 60 * 1000, // 30 minutes
    regenerateOnLogin: true,
    invalidateOnLogout: true,
    preventFixation: true,
    trackConcurrentSessions: true,
    maxConcurrentSessions: 3
  },

  // Compliance Standards
  complianceStandards: {
    owasp: {
      top10: true,
      asvs: 'Level 2',
      samm: 'Maturity Level 2'
    },
    iso27001: true,
    soc2: 'Type II',
    gdpr: true,
    ccpa: true,
    hipaa: false, // Not applicable for this app
    pci: false    // Not applicable for this app
  },

  // Security Testing Thresholds
  testingThresholds: {
    maxResponseTime: 500, // ms
    minPasswordStrength: 8,
    maxFailedLogins: 5,
    minEncryptionKeyLength: 32,
    maxSessionDuration: 30 * 60 * 1000, // 30 minutes
    minAuditLogRetention: 365 * 24 * 60 * 60 * 1000, // 1 year
    maxDataRetention: 7 * 365 * 24 * 60 * 60 * 1000, // 7 years
    minBackupFrequency: 24 * 60 * 60 * 1000 // Daily
  }
};

export const SecurityTestCases = {
  authentication: [
    'Password complexity validation',
    'Brute force protection',
    'Account lockout mechanism',
    'JWT token validation',
    'Session management',
    'Multi-factor authentication readiness'
  ],

  authorization: [
    'Role-based access control',
    'Resource ownership validation',
    'Privilege escalation prevention',
    'API endpoint protection',
    'Data access restrictions'
  ],

  dataProtection: [
    'Data encryption at rest',
    'Data encryption in transit',
    'PII anonymization',
    'Secure data deletion',
    'Data backup security',
    'Privacy compliance'
  ],

  inputValidation: [
    'SQL injection prevention',
    'XSS attack prevention',
    'CSRF protection',
    'File upload security',
    'Input sanitization',
    'Output encoding'
  ],

  networkSecurity: [
    'HTTPS enforcement',
    'Security headers implementation',
    'CORS policy validation',
    'Rate limiting effectiveness',
    'DDoS protection readiness'
  ],

  monitoring: [
    'Security event logging',
    'Anomaly detection',
    'Audit trail completeness',
    'Incident response readiness',
    'Compliance reporting'
  ]
};

export default { SecurityConfig, SecurityTestCases };