/**
 * Unit Tests for Gesture Recognition System
 * Tests MediaPipe integration, gesture classification, and error handling
 */

import { jest } from '@jest/globals';

// Mock MediaPipe
const mockMediaPipe = {
  Hands: jest.fn(),
  Camera: jest.fn(),
  drawConnectors: jest.fn(),
  drawLandmarks: jest.fn(),
  HAND_CONNECTIONS: []
};

// Mock TensorFlow.js
const mockTensorFlow = {
  ready: jest.fn().mockResolvedValue(true),
  getBackend: jest.fn().mockReturnValue('webgl'),
  sequential: jest.fn(),
  layers: {
    dense: jest.fn(),
    dropout: jest.fn()
  },
  train: {
    adam: jest.fn()
  },
  tensor2d: jest.fn(),
  loadLayersModel: jest.fn(),
  memory: jest.fn().mockReturnValue({ numTensors: 0, numDataBuffers: 0 })
};

// Mock implementations
jest.mock('@mediapipe/hands', () => mockMediaPipe);
jest.mock('@mediapipe/camera_utils', () => ({ Camera: mockMediaPipe.Camera }));
jest.mock('@mediapipe/drawing_utils', () => ({
  drawConnectors: mockMediaPipe.drawConnectors,
  drawLandmarks: mockMediaPipe.drawLandmarks
}));
jest.mock('@tensorflow/tfjs', () => mockTensorFlow);

// Import modules after mocking
import MediaPipeHandsManager from '../utils/mediapipe.js';
import { GestureClassifier } from '../utils/gestureClassification.js';
import {
  normalizeLandmarks,
  extractGestureFeatures,
  validateGestureQuality,
  prepareGestureForStorage
} from '../utils/gestureCapture.js';

describe('MediaPipe Hands Integration', () => {
  let mediaPipeManager;
  let mockVideoElement;
  let mockCanvasElement;
  let mockCanvasContext;

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();
    
    // Create mock DOM elements
    mockCanvasContext = {
      save: jest.fn(),
      restore: jest.fn(),
      clearRect: jest.fn(),
      drawImage: jest.fn(),
      fillStyle: '',
      font: '',
      fillText: jest.fn()
    };
    
    mockVideoElement = {
      addEventListener: jest.fn(),
      removeEventListener: jest.fn()
    };
    
    mockCanvasElement = {
      getContext: jest.fn().mockReturnValue(mockCanvasContext),
      width: 640,
      height: 480
    };

    // Mock MediaPipe Hands instance
    const mockHandsInstance = {
      setOptions: jest.fn(),
      onResults: jest.fn(),
      send: jest.fn().mockResolvedValue(true)
    };
    
    mockMediaPipe.Hands.mockReturnValue(mockHandsInstance);
    
    // Mock Camera instance
    const mockCameraInstance = {
      start: jest.fn().mockResolvedValue(true),
      stop: jest.fn()
    };
    
    mockMediaPipe.Camera.mockReturnValue(mockCameraInstance);
    
    mediaPipeManager = new MediaPipeHandsManager();
  });

  test('should initialize MediaPipe Hands successfully', async () => {
    const mockCallback = jest.fn();
    
    const result = await mediaPipeManager.initialize(
      mockVideoElement,
      mockCanvasElement,
      mockCallback
    );
    
    expect(result).toBe(true);
    expect(mediaPipeManager.isInitialized).toBe(true);
    expect(mockMediaPipe.Hands).toHaveBeenCalled();
    expect(mockMediaPipe.Camera).toHaveBeenCalled();
  });

  test('should handle MediaPipe initialization failure', async () => {
    mockMediaPipe.Hands.mockImplementation(() => {
      throw new Error('MediaPipe initialization failed');
    });
    
    const mockCallback = jest.fn();
    
    await expect(
      mediaPipeManager.initialize(mockVideoElement, mockCanvasElement, mockCallback)
    ).rejects.toThrow('MediaPipe initialization failed');
    
    expect(mediaPipeManager.isInitialized).toBe(false);
  });

  test('should start camera and detection successfully', async () => {
    const mockCallback = jest.fn();
    await mediaPipeManager.initialize(mockVideoElement, mockCanvasElement, mockCallback);
    
    await mediaPipeManager.start();
    
    expect(mediaPipeManager.isActive).toBe(true);
  });

  test('should stop camera and detection', async () => {
    const mockCallback = jest.fn();
    await mediaPipeManager.initialize(mockVideoElement, mockCanvasElement, mockCallback);
    await mediaPipeManager.start();
    
    mediaPipeManager.stop();
    
    expect(mediaPipeManager.isActive).toBe(false);
  });

  test('should process hand detection results correctly', async () => {
    const mockCallback = jest.fn();
    await mediaPipeManager.initialize(mockVideoElement, mockCanvasElement, mockCallback);
    
    const mockResults = {
      image: { width: 640, height: 480 },
      multiHandLandmarks: [
        Array(21).fill().map((_, i) => ({ x: i * 0.05, y: i * 0.05, z: 0 }))
      ],
      multiHandedness: [{ label: 'Right', score: 0.9 }]
    };
    
    mediaPipeManager.handleResults(mockResults);
    
    expect(mockCallback).toHaveBeenCalledWith(
      expect.objectContaining({
        hands: expect.arrayContaining([
          expect.objectContaining({
            handedness: 'Right',
            confidence: 0.9,
            landmarks: expect.any(Object)
          })
        ])
      })
    );
  });

  test('should handle no hands detected', async () => {
    const mockCallback = jest.fn();
    await mediaPipeManager.initialize(mockVideoElement, mockCanvasElement, mockCallback);
    
    const mockResults = {
      image: { width: 640, height: 480 },
      multiHandLandmarks: null,
      multiHandedness: null
    };
    
    mediaPipeManager.handleResults(mockResults);
    
    expect(mockCallback).toHaveBeenCalledWith(
      expect.objectContaining({
        hands: []
      })
    );
  });

  test('should cleanup resources properly', () => {
    mediaPipeManager.cleanup();
    
    expect(mediaPipeManager.isInitialized).toBe(false);
    expect(mediaPipeManager.isActive).toBe(false);
    expect(mediaPipeManager.hands).toBeNull();
    expect(mediaPipeManager.camera).toBeNull();
  });
});

describe('Gesture Classification', () => {
  let gestureClassifier;

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Mock TensorFlow model
    const mockModel = {
      setOptions: jest.fn(),
      compile: jest.fn(),
      fit: jest.fn().mockResolvedValue({ history: {} }),
      predict: jest.fn().mockReturnValue({
        data: jest.fn().mockResolvedValue([0.1, 0.8, 0.05, 0.05])
      }),
      evaluate: jest.fn().mockReturnValue([
        { data: jest.fn().mockResolvedValue([0.2]) },
        { data: jest.fn().mockResolvedValue([0.85]) }
      ]),
      save: jest.fn().mockResolvedValue(true),
      dispose: jest.fn(),
      countParams: jest.fn().mockReturnValue(1000),
      summary: jest.fn()
    };
    
    mockTensorFlow.sequential.mockReturnValue(mockModel);
    mockTensorFlow.loadLayersModel.mockRejectedValue(new Error('No model found'));
    
    gestureClassifier = new GestureClassifier();
  });

  test('should initialize TensorFlow.js classifier', async () => {
    const result = await gestureClassifier.initialize();
    
    expect(result).toBe(true);
    expect(gestureClassifier.isLoaded).toBe(true);
    expect(mockTensorFlow.ready).toHaveBeenCalled();
  });

  test('should create new model when no existing model found', async () => {
    await gestureClassifier.initialize();
    
    expect(mockTensorFlow.sequential).toHaveBeenCalled();
    expect(gestureClassifier.model).toBeDefined();
  });

  test('should prepare training data correctly', () => {
    const mockGestureData = [
      {
        label: 'thumbs_up',
        hands: [{
          features: {
            coordinates: Array(63).fill(0.5)
          }
        }]
      },
      {
        label: 'peace',
        hands: [{
          features: {
            coordinates: Array(63).fill(0.3)
          }
        }]
      }
    ];
    
    mockTensorFlow.tensor2d.mockReturnValue({
      dispose: jest.fn()
    });
    
    const result = gestureClassifier.prepareTrainingData(mockGestureData);
    
    expect(result.sampleCount).toBe(2);
    expect(result.labelMap.size).toBe(2);
    expect(mockTensorFlow.tensor2d).toHaveBeenCalledTimes(2);
  });

  test('should train model with gesture data', async () => {
    await gestureClassifier.initialize();
    
    const mockGestureData = Array(20).fill().map((_, i) => ({
      label: i % 2 === 0 ? 'thumbs_up' : 'peace',
      hands: [{
        features: {
          coordinates: Array(63).fill(Math.random())
        }
      }]
    }));
    
    const mockTensor = {
      slice: jest.fn().mockReturnThis(),
      dispose: jest.fn()
    };
    
    mockTensorFlow.tensor2d.mockReturnValue(mockTensor);
    
    const progressCallback = jest.fn();
    await gestureClassifier.trainModel(mockGestureData, progressCallback);
    
    expect(gestureClassifier.model.fit).toHaveBeenCalled();
    expect(progressCallback).toHaveBeenCalled();
  });

  test('should predict gesture from landmark data', async () => {
    await gestureClassifier.initialize();
    gestureClassifier.gestureLabels = ['thumbs_up', 'peace', 'ok', 'point'];
    
    const mockLandmarkData = Array(63).fill(0.5);
    
    const mockTensor = {
      dispose: jest.fn()
    };
    
    const mockPrediction = {
      data: jest.fn().mockResolvedValue([0.1, 0.8, 0.05, 0.05]),
      dispose: jest.fn()
    };
    
    mockTensorFlow.tensor2d.mockReturnValue(mockTensor);
    gestureClassifier.model.predict.mockReturnValue(mockPrediction);
    
    const result = await gestureClassifier.predictGesture(mockLandmarkData);
    
    expect(result.topPrediction.label).toBe('peace');
    expect(result.topPrediction.confidence).toBe(0.8);
    expect(result.predictions).toHaveLength(3);
  });

  test('should handle prediction errors', async () => {
    await gestureClassifier.initialize();
    
    const invalidLandmarkData = Array(50).fill(0.5); // Wrong size
    
    await expect(
      gestureClassifier.predictGesture(invalidLandmarkData)
    ).rejects.toThrow('Invalid landmark data');
  });

  test('should evaluate model performance', async () => {
    await gestureClassifier.initialize();
    
    const mockTestData = [
      {
        label: 'thumbs_up',
        hands: [{
          features: {
            coordinates: Array(63).fill(0.5)
          }
        }]
      }
    ];
    
    const mockTensor = {
      dispose: jest.fn()
    };
    
    mockTensorFlow.tensor2d.mockReturnValue(mockTensor);
    
    const result = await gestureClassifier.evaluateModel(mockTestData);
    
    expect(result.loss).toBe(0.2);
    expect(result.accuracy).toBe(0.85);
    expect(result.sampleCount).toBe(1);
  });

  test('should dispose resources properly', () => {
    gestureClassifier.model = { dispose: jest.fn() };
    gestureClassifier.isLoaded = true;
    
    gestureClassifier.dispose();
    
    expect(gestureClassifier.model).toBeNull();
    expect(gestureClassifier.isLoaded).toBe(false);
  });
});

describe('Gesture Capture Utilities', () => {
  test('should normalize landmarks correctly', () => {
    const mockLandmarks = [
      { x: 0.5, y: 0.5, z: 0.0, visibility: 1.0 }, // wrist
      { x: 0.6, y: 0.4, z: 0.1, visibility: 0.9 },
      { x: 0.4, y: 0.6, z: -0.1, visibility: 0.8 }
    ];
    
    const normalized = normalizeLandmarks(mockLandmarks);
    
    expect(normalized).toHaveLength(3);
    expect(normalized[0]).toEqual({ x: 0, y: 0, z: 0, visibility: 1.0 }); // wrist at origin
    expect(normalized[1].x).toBeCloseTo(0.5); // relative to wrist and scaled
    expect(normalized[2].x).toBeCloseTo(-0.5);
  });

  test('should extract gesture features', () => {
    const mockNormalizedLandmarks = Array(21).fill().map((_, i) => ({
      x: i * 0.05,
      y: i * 0.05,
      z: 0,
      visibility: 1.0
    }));
    
    const features = extractGestureFeatures(mockNormalizedLandmarks);
    
    expect(features).toBeDefined();
    expect(features.coordinates).toHaveLength(63); // 21 * 3
    expect(features.fingerTips).toHaveLength(5);
    expect(features.distances).toBeDefined();
    expect(features.angles).toBeDefined();
  });

  test('should validate gesture quality', () => {
    const goodGestureData = {
      hands: [{
        confidence: 0.9,
        landmarks: {
          normalized: Array(21).fill({ x: 0, y: 0, z: 0, visibility: 0.95 }),
          boundingBox: { width: 0.3, height: 0.4 }
        }
      }]
    };
    
    const validation = validateGestureQuality(goodGestureData);
    
    expect(validation.isValid).toBe(true);
    expect(validation.score).toBeGreaterThan(60);
    expect(validation.issues).toHaveLength(0);
  });

  test('should identify poor quality gestures', () => {
    const poorGestureData = {
      hands: [{
        confidence: 0.3, // Low confidence
        landmarks: {
          normalized: Array(21).fill({ x: 0, y: 0, z: 0, visibility: 0.4 }), // Poor visibility
          boundingBox: { width: 0.05, height: 0.05 } // Too small
        }
      }]
    };
    
    const validation = validateGestureQuality(poorGestureData);
    
    expect(validation.isValid).toBe(false);
    expect(validation.score).toBeLessThan(60);
    expect(validation.issues.length).toBeGreaterThan(0);
  });

  test('should prepare gesture for storage', () => {
    const mockRawGestureData = {
      hands: [{
        handedness: 'Right',
        confidence: 0.9,
        landmarks: {
          raw: Array(21).fill().map((_, i) => ({ x: i * 0.05, y: i * 0.05, z: 0 })),
          boundingBox: { width: 0.3, height: 0.4 },
          center: { x: 0.5, y: 0.5 }
        }
      }],
      imageWidth: 640,
      imageHeight: 480
    };
    
    const prepared = prepareGestureForStorage(mockRawGestureData, 'thumbs_up', 'user123');
    
    expect(prepared.userId).toBe('user123');
    expect(prepared.label).toBe('thumbs_up');
    expect(prepared.hands).toHaveLength(1);
    expect(prepared.hands[0].features).toBeDefined();
    expect(prepared.metadata.quality).toBeDefined();
  });
});

describe('Camera Access Error Handling', () => {
  let originalGetUserMedia;

  beforeEach(() => {
    // Mock navigator.mediaDevices.getUserMedia
    originalGetUserMedia = global.navigator?.mediaDevices?.getUserMedia;
    
    global.navigator = {
      mediaDevices: {
        getUserMedia: jest.fn()
      }
    };
  });

  afterEach(() => {
    if (originalGetUserMedia) {
      global.navigator.mediaDevices.getUserMedia = originalGetUserMedia;
    }
  });

  test('should handle camera permission denied', async () => {
    const permissionError = new Error('Permission denied');
    permissionError.name = 'NotAllowedError';
    
    global.navigator.mediaDevices.getUserMedia.mockRejectedValue(permissionError);
    
    const mediaPipeManager = new MediaPipeHandsManager();
    
    await expect(mediaPipeManager.start()).rejects.toThrow();
  });

  test('should handle no camera found', async () => {
    const notFoundError = new Error('No camera found');
    notFoundError.name = 'NotFoundError';
    
    global.navigator.mediaDevices.getUserMedia.mockRejectedValue(notFoundError);
    
    const mediaPipeManager = new MediaPipeHandsManager();
    
    await expect(mediaPipeManager.start()).rejects.toThrow();
  });

  test('should handle camera in use by another application', async () => {
    const inUseError = new Error('Camera in use');
    inUseError.name = 'NotReadableError';
    
    global.navigator.mediaDevices.getUserMedia.mockRejectedValue(inUseError);
    
    const mediaPipeManager = new MediaPipeHandsManager();
    
    await expect(mediaPipeManager.start()).rejects.toThrow();
  });
});

describe('Integration Tests', () => {
  test('should integrate MediaPipe with gesture classification', async () => {
    const mediaPipeManager = new MediaPipeHandsManager();
    const gestureClassifier = new GestureClassifier();
    
    // Mock successful initialization
    const mockVideoElement = {};
    const mockCanvasElement = { getContext: jest.fn().mockReturnValue({}) };
    
    await mediaPipeManager.initialize(mockVideoElement, mockCanvasElement, jest.fn());
    await gestureClassifier.initialize();
    
    expect(mediaPipeManager.isInitialized).toBe(true);
    expect(gestureClassifier.isLoaded).toBe(true);
  });

  test('should handle end-to-end gesture recognition workflow', async () => {
    // Mock the complete workflow from hand detection to gesture prediction
    const mockHandData = {
      handedness: 'Right',
      confidence: 0.9,
      landmarks: {
        raw: Array(21).fill().map((_, i) => ({ x: i * 0.05, y: i * 0.05, z: 0 })),
        normalized: Array(21).fill().map((_, i) => ({ x: i * 0.05, y: i * 0.05, z: 0, visibility: 1.0 }))
      }
    };
    
    // Extract features
    const features = extractGestureFeatures(mockHandData.landmarks.normalized);
    expect(features).toBeDefined();
    expect(features.coordinates).toHaveLength(63);
    
    // Validate quality
    const gestureData = { hands: [mockHandData] };
    const quality = validateGestureQuality(gestureData);
    expect(quality.isValid).toBe(true);
    
    // Prepare for storage
    const prepared = prepareGestureForStorage(gestureData, 'thumbs_up', 'user123');
    expect(prepared.hands[0].features).toBeDefined();
  });
});