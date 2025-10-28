/**
 * Gesture Recognition Performance Testing
 * Tests ML model performance and real-time processing capabilities
 */

import { jest } from '@jest/globals';

// Mock MediaPipe and TensorFlow.js
const mockMediaPipe = {
  Hands: jest.fn().mockImplementation(() => ({
    setOptions: jest.fn(),
    onResults: jest.fn(),
    send: jest.fn().mockResolvedValue(undefined),
    initialize: jest.fn().mockResolvedValue(undefined),
    close: jest.fn()
  })),
  HAND_CONNECTIONS: [],
  drawConnectors: jest.fn(),
  drawLandmarks: jest.fn()
};

const mockTensorFlow = {
  loadLayersModel: jest.fn().mockResolvedValue({
    predict: jest.fn().mockReturnValue({
      dataSync: jest.fn().mockReturnValue([0.9, 0.1, 0.05, 0.02, 0.01])
    }),
    dispose: jest.fn()
  }),
  tensor2d: jest.fn().mockReturnValue({
    dispose: jest.fn()
  }),
  ready: jest.fn().mockResolvedValue(undefined)
};

jest.unstable_mockModule('@mediapipe/hands', () => mockMediaPipe);
jest.unstable_mockModule('@tensorflow/tfjs', () => mockTensorFlow);

describe('Gesture Recognition Performance', () => {
  let mockVideoElement;
  let mockCanvasElement;
  let mockCanvasContext;
  let initializeMediaPipe;
  let classifyGesture;

  beforeAll(async () => {
    // Import modules after mocking
    const mediapipeModule = await import('../../utils/mediapipe.js');
    const gestureModule = await import('../../utils/gestureClassification.js');
    initializeMediaPipe = mediapipeModule.initializeMediaPipe;
    classifyGesture = gestureModule.classifyGesture;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Mock video element
    mockVideoElement = {
      videoWidth: 640,
      videoHeight: 480,
      play: jest.fn(),
      pause: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn()
    };

    // Mock canvas context
    mockCanvasContext = {
      drawImage: jest.fn(),
      clearRect: jest.fn(),
      fillRect: jest.fn(),
      beginPath: jest.fn(),
      arc: jest.fn(),
      fill: jest.fn(),
      stroke: jest.fn(),
      moveTo: jest.fn(),
      lineTo: jest.fn(),
      closePath: jest.fn()
    };

    // Mock canvas element
    mockCanvasElement = {
      width: 640,
      height: 480,
      getContext: jest.fn().mockReturnValue(mockCanvasContext)
    };

    global.document = {
      createElement: jest.fn().mockReturnValue(mockCanvasElement),
      getElementById: jest.fn().mockReturnValue(mockVideoElement)
    };
  });

  describe('MediaPipe Initialization Performance', () => {
    test('should initialize MediaPipe within acceptable time', async () => {
      const startTime = Date.now();
      
      await initializeMediaPipe(mockVideoElement, mockCanvasElement);
      
      const initTime = Date.now() - startTime;
      
      console.log(`MediaPipe initialization time: ${initTime}ms`);
      expect(initTime).toBeLessThan(2000); // Should initialize within 2 seconds
    });

    test('should handle multiple rapid initializations', async () => {
      const initPromises = [];
      const startTime = Date.now();

      // Try to initialize MediaPipe multiple times rapidly
      for (let i = 0; i < 5; i++) {
        initPromises.push(initializeMediaPipe(mockVideoElement, mockCanvasElement));
      }

      await Promise.allSettled(initPromises);
      const totalTime = Date.now() - startTime;

      console.log(`Multiple MediaPipe initializations time: ${totalTime}ms`);
      expect(totalTime).toBeLessThan(5000);
    });
  });

  describe('Real-time Gesture Processing Performance', () => {
    test('should process gesture frames at 30 FPS rate', async () => {
      const targetFPS = 30;
      const testDuration = 1000; // 1 second
      const expectedFrames = Math.floor((testDuration / 1000) * targetFPS);
      
      let processedFrames = 0;
      const startTime = Date.now();

      // Mock landmark data
      const mockLandmarks = Array(21).fill().map((_, i) => ({
        x: Math.random(),
        y: Math.random(),
        z: Math.random()
      }));

      // Simulate processing frames at target FPS
      const frameInterval = 1000 / targetFPS;
      const processFrame = async () => {
        const frameStartTime = Date.now();
        
        // Simulate gesture processing
        await classifyGesture(mockLandmarks);
        processedFrames++;
        
        const frameProcessTime = Date.now() - frameStartTime;
        
        // Frame processing should be faster than frame interval
        expect(frameProcessTime).toBeLessThan(frameInterval);
        
        if (Date.now() - startTime < testDuration) {
          setTimeout(processFrame, Math.max(0, frameInterval - frameProcessTime));
        }
      };

      await processFrame();
      
      const actualFPS = processedFrames / (testDuration / 1000);
      console.log(`Processed ${processedFrames} frames in ${testDuration}ms (${actualFPS.toFixed(1)} FPS)`);
      
      // Should achieve at least 25 FPS (83% of target)
      expect(actualFPS).toBeGreaterThan(25);
    });

    test('should maintain performance under continuous processing', async () => {
      const processingDuration = 5000; // 5 seconds
      const frameCount = 150; // 30 FPS for 5 seconds
      const frameTimes = [];
      
      const mockLandmarks = Array(21).fill().map(() => ({
        x: Math.random(),
        y: Math.random(),
        z: Math.random()
      }));

      for (let i = 0; i < frameCount; i++) {
        const frameStart = Date.now();
        
        await classifyGesture(mockLandmarks);
        
        const frameTime = Date.now() - frameStart;
        frameTimes.push(frameTime);
        
        // Small delay to simulate real-time processing
        await new Promise(resolve => setTimeout(resolve, 33)); // ~30 FPS
      }

      const averageFrameTime = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
      const maxFrameTime = Math.max(...frameTimes);
      const minFrameTime = Math.min(...frameTimes);
      
      console.log(`Continuous Processing Performance:
        - Average frame time: ${averageFrameTime.toFixed(2)}ms
        - Max frame time: ${maxFrameTime}ms
        - Min frame time: ${minFrameTime}ms
        - Frame time variance: ${(maxFrameTime - minFrameTime)}ms
      `);

      expect(averageFrameTime).toBeLessThan(30); // Average under 30ms
      expect(maxFrameTime).toBeLessThan(100); // No frame should take more than 100ms
    });
  });

  describe('Gesture Classification Performance', () => {
    test('should classify gestures within acceptable time limits', async () => {
      const testGestures = [
        'hello', 'goodbye', 'yes', 'no', 'thank_you',
        'please', 'sorry', 'help', 'stop', 'go'
      ];

      const classificationTimes = [];

      for (const gesture of testGestures) {
        const mockLandmarks = Array(21).fill().map(() => ({
          x: Math.random(),
          y: Math.random(),
          z: Math.random()
        }));

        const startTime = Date.now();
        const result = await classifyGesture(mockLandmarks);
        const classificationTime = Date.now() - startTime;

        classificationTimes.push(classificationTime);
        
        expect(result).toBeDefined();
        expect(classificationTime).toBeLessThan(50); // Each classification under 50ms
      }

      const averageTime = classificationTimes.reduce((a, b) => a + b, 0) / classificationTimes.length;
      console.log(`Average gesture classification time: ${averageTime.toFixed(2)}ms`);
      
      expect(averageTime).toBeLessThan(25); // Average under 25ms
    });

    test('should handle batch gesture classification efficiently', async () => {
      const batchSize = 10;
      const mockGestureBatch = Array(batchSize).fill().map(() => 
        Array(21).fill().map(() => ({
          x: Math.random(),
          y: Math.random(),
          z: Math.random()
        }))
      );

      const startTime = Date.now();
      
      const batchPromises = mockGestureBatch.map(landmarks => 
        classifyGesture(landmarks)
      );
      
      const results = await Promise.all(batchPromises);
      const batchTime = Date.now() - startTime;
      
      console.log(`Batch classification (${batchSize} gestures): ${batchTime}ms`);
      console.log(`Average per gesture in batch: ${(batchTime / batchSize).toFixed(2)}ms`);
      
      expect(results.length).toBe(batchSize);
      expect(batchTime).toBeLessThan(batchSize * 30); // Should be more efficient than individual calls
    });
  });

  describe('Memory Usage During Gesture Processing', () => {
    test('should not cause memory leaks during extended processing', async () => {
      const initialMemory = process.memoryUsage();
      const processingCycles = 50;

      for (let i = 0; i < processingCycles; i++) {
        const mockLandmarks = Array(21).fill().map(() => ({
          x: Math.random(),
          y: Math.random(),
          z: Math.random()
        }));

        await classifyGesture(mockLandmarks);
        
        // Simulate some additional processing
        const tempData = new Array(1000).fill().map(() => Math.random());
        tempData.length; // Use the data
      }

      const finalMemory = process.memoryUsage();
      const memoryIncrease = finalMemory.heapUsed - initialMemory.heapUsed;
      const memoryIncreasePercentage = (memoryIncrease / initialMemory.heapUsed) * 100;

      console.log(`Gesture Processing Memory Test:
        - Processing cycles: ${processingCycles}
        - Memory increase: ${Math.round(memoryIncrease / 1024 / 1024)}MB
        - Percentage increase: ${memoryIncreasePercentage.toFixed(2)}%
      `);

      // Memory increase should be minimal (less than 30%)
      expect(memoryIncreasePercentage).toBeLessThan(30);
    });

    test('should properly dispose of TensorFlow tensors', async () => {
      const tensorCreationCount = 20;
      let tensorsCreated = 0;
      let tensorsDisposed = 0;

      // Override tensor creation to track disposal
      const originalTensor2d = mockTensorFlow.tensor2d;
      mockTensorFlow.tensor2d = jest.fn().mockImplementation((...args) => {
        tensorsCreated++;
        return {
          dispose: jest.fn(() => {
            tensorsDisposed++;
          })
        };
      });

      // Process multiple gestures
      for (let i = 0; i < tensorCreationCount; i++) {
        const mockLandmarks = Array(21).fill().map(() => ({
          x: Math.random(),
          y: Math.random(),
          z: Math.random()
        }));

        await classifyGesture(mockLandmarks);
      }

      console.log(`Tensor Management:
        - Tensors created: ${tensorsCreated}
        - Tensors disposed: ${tensorsDisposed}
        - Disposal rate: ${((tensorsDisposed / tensorsCreated) * 100).toFixed(1)}%
      `);

      // All tensors should be properly disposed
      expect(tensorsDisposed).toBeGreaterThan(tensorsCreated * 0.8); // At least 80% disposal rate

      // Restore original function
      mockTensorFlow.tensor2d = originalTensor2d;
    });
  });

  describe('Concurrent Gesture Processing', () => {
    test('should handle multiple simultaneous gesture recognitions', async () => {
      const concurrentProcesses = 5;
      const gesturePromises = [];
      const startTime = Date.now();

      for (let i = 0; i < concurrentProcesses; i++) {
        const mockLandmarks = Array(21).fill().map(() => ({
          x: Math.random(),
          y: Math.random(),
          z: Math.random()
        }));

        gesturePromises.push(classifyGesture(mockLandmarks));
      }

      const results = await Promise.all(gesturePromises);
      const totalTime = Date.now() - startTime;

      console.log(`Concurrent gesture processing:
        - Processes: ${concurrentProcesses}
        - Total time: ${totalTime}ms
        - Average per process: ${(totalTime / concurrentProcesses).toFixed(2)}ms
      `);

      expect(results.length).toBe(concurrentProcesses);
      expect(totalTime).toBeLessThan(concurrentProcesses * 40); // Should be more efficient than sequential
    });
  });

  describe('Performance Under Load', () => {
    test('should maintain accuracy under high processing load', async () => {
      const highLoadIterations = 100;
      const accuracyThreshold = 0.8;
      let accurateClassifications = 0;

      for (let i = 0; i < highLoadIterations; i++) {
        // Create consistent landmark pattern for known gesture
        const mockLandmarks = Array(21).fill().map((_, index) => ({
          x: 0.5 + (index * 0.01), // Predictable pattern
          y: 0.5 + (index * 0.01),
          z: 0.0
        }));

        const result = await classifyGesture(mockLandmarks);
        
        // Mock classification should return consistent results for consistent input
        if (result && result.confidence > 0.7) {
          accurateClassifications++;
        }
      }

      const accuracyRate = accurateClassifications / highLoadIterations;
      
      console.log(`High Load Accuracy Test:
        - Iterations: ${highLoadIterations}
        - Accurate classifications: ${accurateClassifications}
        - Accuracy rate: ${(accuracyRate * 100).toFixed(1)}%
      `);

      expect(accuracyRate).toBeGreaterThan(accuracyThreshold);
    });
  });
});