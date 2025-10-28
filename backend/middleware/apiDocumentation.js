/**
 * API Documentation and Validation Middleware
 * Provides automatic API documentation and request/response validation
 */

// API endpoint documentation registry
const apiRegistry = new Map()

/**
 * Register API endpoint with documentation
 */
export const documentAPI = (options) => {
  return (req, res, next) => {
    const key = `${req.method}:${req.route?.path || req.path}`
    
    if (!apiRegistry.has(key)) {
      apiRegistry.set(key, {
        method: req.method,
        path: req.route?.path || req.path,
        ...options,
        lastAccessed: new Date(),
        accessCount: 0
      })
    }
    
    // Update access statistics
    const doc = apiRegistry.get(key)
    doc.accessCount++
    doc.lastAccessed = new Date()
    
    next()
  }
}

/**
 * API Documentation for Authentication Endpoints
 */
export const authEndpointDocs = {
  register: {
    summary: 'Register a new user account',
    description: 'Creates a new user account with username, email, and password',
    tags: ['Authentication'],
    requestBody: {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['username', 'email', 'password'],
            properties: {
              username: {
                type: 'string',
                minLength: 3,
                maxLength: 30,
                pattern: '^[a-zA-Z0-9_-]+$',
                description: 'Unique username (3-30 characters, alphanumeric, underscore, hyphen)'
              },
              email: {
                type: 'string',
                format: 'email',
                description: 'Valid email address'
              },
              password: {
                type: 'string',
                minLength: 8,
                description: 'Password (min 8 chars, must contain uppercase, lowercase, number, special char)'
              }
            }
          }
        }
      }
    },
    responses: {
      200: {
        description: 'User registered successfully',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                username: { type: 'string' },
                email: { type: 'string' },
                token: { type: 'string' },
                refreshToken: { type: 'string' }
              }
            }
          }
        }
      },
      400: { description: 'Validation error or user already exists' },
      429: { description: 'Rate limit exceeded' }
    }
  },
  
  login: {
    summary: 'Authenticate user and get access token',
    description: 'Authenticates user with email and password, returns JWT tokens',
    tags: ['Authentication'],
    requestBody: {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['email', 'password'],
            properties: {
              email: { type: 'string', format: 'email' },
              password: { type: 'string' }
            }
          }
        }
      }
    },
    responses: {
      200: {
        description: 'Login successful',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                username: { type: 'string' },
                email: { type: 'string' },
                token: { type: 'string' },
                refreshToken: { type: 'string' }
              }
            }
          }
        }
      },
      401: { description: 'Invalid credentials' },
      429: { description: 'Rate limit exceeded' }
    }
  }
}

/**
 * API Documentation for Gesture Endpoints
 */
export const gestureEndpointDocs = {
  saveGesture: {
    summary: 'Save a gesture sample',
    description: 'Saves hand landmark data with gesture label for training',
    tags: ['Gestures'],
    security: [{ bearerAuth: [] }],
    requestBody: {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            required: ['label', 'hands'],
            properties: {
              label: {
                type: 'string',
                description: 'Gesture label/name'
              },
              hands: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    handedness: { type: 'string', enum: ['Left', 'Right'] },
                    confidence: { type: 'number', minimum: 0, maximum: 1 },
                    landmarks: {
                      type: 'object',
                      properties: {
                        raw: {
                          type: 'array',
                          items: {
                            type: 'object',
                            properties: {
                              x: { type: 'number' },
                              y: { type: 'number' },
                              z: { type: 'number' },
                              visibility: { type: 'number' }
                            }
                          }
                        }
                      }
                    }
                  }
                }
              },
              metadata: {
                type: 'object',
                properties: {
                  quality: {
                    type: 'object',
                    properties: {
                      score: { type: 'number', minimum: 0, maximum: 100 }
                    }
                  }
                }
              }
            }
          }
        }
      }
    },
    responses: {
      200: { description: 'Gesture saved successfully' },
      400: { description: 'Invalid gesture data' },
      401: { description: 'Authentication required' },
      429: { description: 'Rate limit exceeded' }
    }
  },
  
  getGestures: {
    summary: 'Get user gesture samples',
    description: 'Retrieves gesture samples for the authenticated user',
    tags: ['Gestures'],
    security: [{ bearerAuth: [] }],
    parameters: [
      {
        name: 'label',
        in: 'query',
        description: 'Filter by gesture label',
        schema: { type: 'string' }
      },
      {
        name: 'limit',
        in: 'query',
        description: 'Number of results to return',
        schema: { type: 'integer', minimum: 1, maximum: 1000, default: 100 }
      },
      {
        name: 'offset',
        in: 'query',
        description: 'Number of results to skip',
        schema: { type: 'integer', minimum: 0, default: 0 }
      }
    ],
    responses: {
      200: {
        description: 'Gesture samples retrieved successfully',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                samples: { type: 'array' },
                pagination: { type: 'object' },
                stats: { type: 'object' }
              }
            }
          }
        }
      },
      401: { description: 'Authentication required' }
    }
  }
}

/**
 * Generate OpenAPI specification
 */
export const generateOpenAPISpec = () => {
  const spec = {
    openapi: '3.0.0',
    info: {
      title: 'SignPlay API',
      version: process.env.API_VERSION || '1.0.0',
      description: 'API for SignPlay - Sign Language Learning Platform',
      contact: {
        name: 'SignPlay Support',
        email: 'support@signplay.app'
      },
      license: {
        name: 'MIT',
        url: 'https://opensource.org/licenses/MIT'
      }
    },
    servers: [
      {
        url: process.env.API_BASE_URL || 'http://localhost:5000',
        description: process.env.NODE_ENV === 'production' ? 'Production server' : 'Development server'
      }
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT'
        }
      },
      schemas: {
        Error: {
          type: 'object',
          properties: {
            error: { type: 'string' },
            code: { type: 'string' },
            details: { type: 'array', items: { type: 'string' } }
          }
        },
        User: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            username: { type: 'string' },
            email: { type: 'string' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' }
          }
        },
        GestureSample: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            userId: { type: 'string' },
            gestureLabel: { type: 'string' },
            hands: { type: 'array' },
            metadata: { type: 'object' },
            createdAt: { type: 'string', format: 'date-time' }
          }
        },
        Session: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            userId: { type: 'string' },
            sessionType: { type: 'string' },
            metrics: { type: 'object' },
            status: { type: 'string' },
            createdAt: { type: 'string', format: 'date-time' }
          }
        }
      }
    },
    paths: {},
    tags: [
      { name: 'Authentication', description: 'User authentication and authorization' },
      { name: 'Gestures', description: 'Gesture capture and management' },
      { name: 'Sessions', description: 'Game sessions and progress tracking' },
      { name: 'Health', description: 'System health and monitoring' }
    ]
  }
  
  // Add registered endpoints to the spec
  for (const [key, doc] of apiRegistry.entries()) {
    const [method, path] = key.split(':')
    
    if (!spec.paths[path]) {
      spec.paths[path] = {}
    }
    
    spec.paths[path][method.toLowerCase()] = {
      ...doc,
      'x-access-count': doc.accessCount,
      'x-last-accessed': doc.lastAccessed
    }
  }
  
  return spec
}

/**
 * Serve API documentation
 */
export const serveAPIDocs = (req, res) => {
  const format = req.query.format || 'json'
  const spec = generateOpenAPISpec()
  
  if (format === 'html') {
    // Serve Swagger UI HTML
    const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>SignPlay API Documentation</title>
      <link rel="stylesheet" type="text/css" href="https://unpkg.com/swagger-ui-dist@3.52.5/swagger-ui.css" />
      <style>
        html { box-sizing: border-box; overflow: -moz-scrollbars-vertical; overflow-y: scroll; }
        *, *:before, *:after { box-sizing: inherit; }
        body { margin:0; background: #fafafa; }
      </style>
    </head>
    <body>
      <div id="swagger-ui"></div>
      <script src="https://unpkg.com/swagger-ui-dist@3.52.5/swagger-ui-bundle.js"></script>
      <script src="https://unpkg.com/swagger-ui-dist@3.52.5/swagger-ui-standalone-preset.js"></script>
      <script>
        window.onload = function() {
          const ui = SwaggerUIBundle({
            url: '/api/docs?format=json',
            dom_id: '#swagger-ui',
            deepLinking: true,
            presets: [
              SwaggerUIBundle.presets.apis,
              SwaggerUIStandalonePreset
            ],
            plugins: [
              SwaggerUIBundle.plugins.DownloadUrl
            ],
            layout: "StandaloneLayout"
          });
        };
      </script>
    </body>
    </html>
    `
    res.setHeader('Content-Type', 'text/html')
    res.send(html)
  } else {
    res.json(spec)
  }
}

/**
 * API statistics endpoint
 */
export const getAPIStats = (req, res) => {
  const stats = {
    totalEndpoints: apiRegistry.size,
    endpoints: Array.from(apiRegistry.entries()).map(([key, doc]) => ({
      endpoint: key,
      accessCount: doc.accessCount,
      lastAccessed: doc.lastAccessed,
      tags: doc.tags || []
    })),
    mostAccessed: Array.from(apiRegistry.entries())
      .sort(([,a], [,b]) => b.accessCount - a.accessCount)
      .slice(0, 10)
      .map(([key, doc]) => ({
        endpoint: key,
        accessCount: doc.accessCount
      })),
    recentlyAccessed: Array.from(apiRegistry.entries())
      .sort(([,a], [,b]) => new Date(b.lastAccessed) - new Date(a.lastAccessed))
      .slice(0, 10)
      .map(([key, doc]) => ({
        endpoint: key,
        lastAccessed: doc.lastAccessed
      }))
  }
  
  res.json(stats)
}

/**
 * Request/Response validation middleware
 */
export const validateAPIRequest = (schema) => {
  return (req, res, next) => {
    if (schema.body) {
      // Validate request body
      const validation = validateSchema(req.body, schema.body)
      if (!validation.isValid) {
        return res.status(400).json({
          error: 'Request validation failed',
          code: 'VALIDATION_ERROR',
          details: validation.errors
        })
      }
    }
    
    if (schema.query) {
      // Validate query parameters
      const validation = validateSchema(req.query, schema.query)
      if (!validation.isValid) {
        return res.status(400).json({
          error: 'Query parameter validation failed',
          code: 'VALIDATION_ERROR',
          details: validation.errors
        })
      }
    }
    
    next()
  }
}

/**
 * Simple schema validation function
 */
const validateSchema = (data, schema) => {
  const errors = []
  
  // Check required fields
  if (schema.required) {
    for (const field of schema.required) {
      if (!(field in data)) {
        errors.push(`Missing required field: ${field}`)
      }
    }
  }
  
  // Check field types and constraints
  if (schema.properties) {
    for (const [field, constraints] of Object.entries(schema.properties)) {
      if (field in data) {
        const value = data[field]
        
        // Type validation
        if (constraints.type) {
          const actualType = Array.isArray(value) ? 'array' : typeof value
          if (actualType !== constraints.type) {
            errors.push(`Field ${field} must be of type ${constraints.type}`)
          }
        }
        
        // String constraints
        if (constraints.type === 'string' && typeof value === 'string') {
          if (constraints.minLength && value.length < constraints.minLength) {
            errors.push(`Field ${field} must be at least ${constraints.minLength} characters`)
          }
          if (constraints.maxLength && value.length > constraints.maxLength) {
            errors.push(`Field ${field} cannot exceed ${constraints.maxLength} characters`)
          }
          if (constraints.pattern && !new RegExp(constraints.pattern).test(value)) {
            errors.push(`Field ${field} does not match required pattern`)
          }
        }
        
        // Number constraints
        if (constraints.type === 'number' && typeof value === 'number') {
          if (constraints.minimum !== undefined && value < constraints.minimum) {
            errors.push(`Field ${field} must be at least ${constraints.minimum}`)
          }
          if (constraints.maximum !== undefined && value > constraints.maximum) {
            errors.push(`Field ${field} cannot exceed ${constraints.maximum}`)
          }
        }
        
        // Enum validation
        if (constraints.enum && !constraints.enum.includes(value)) {
          errors.push(`Field ${field} must be one of: ${constraints.enum.join(', ')}`)
        }
      }
    }
  }
  
  return {
    isValid: errors.length === 0,
    errors
  }
}

export default {
  documentAPI,
  authEndpointDocs,
  gestureEndpointDocs,
  generateOpenAPISpec,
  serveAPIDocs,
  getAPIStats,
  validateAPIRequest
}