/**
 * MediaPipe Hands Integration Utility
 * Provides real-time hand landmark detection and tracking
 */

import { Hands } from '@mediapipe/hands';
import { Camera } from '@mediapipe/camera_utils';
import { drawConnectors, drawLandmarks } from '@mediapipe/drawing_utils';
import { HAND_CONNECTIONS } from '@mediapipe/hands';

class MediaPipeHandsManager {
  constructor() {
    this.hands = null;
    this.camera = null;
    this.videoElement = null;
    this.canvasElement = null;
    this.canvasCtx = null;
    this.onResults = null;
    this.isInitialized = false;
    this.isActive = false;
  }

  /**
   * Initialize MediaPipe Hands with proper configuration
   * @param {HTMLVideoElement} videoElement - Video element for camera feed
   * @param {HTMLCanvasElement} canvasElement - Canvas element for drawing landmarks
   * @param {Function} onResultsCallback - Callback function for hand detection results
   */
  async initialize(videoElement, canvasElement, onResultsCallback) {
    try {
      this.videoElement = videoElement;
      this.canvasElement = canvasElement;
      this.canvasCtx = canvasElement.getContext('2d');
      this.onResults = onResultsCallback;

      // Initialize MediaPipe Hands
      this.hands = new Hands({
        locateFile: (file) => {
          return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
        }
      });

      // Configure MediaPipe Hands settings
      this.hands.setOptions({
        maxNumHands: 2,              // Detect up to 2 hands
        modelComplexity: 1,          // 0=lite, 1=full (better accuracy)
        minDetectionConfidence: 0.5, // Minimum confidence for hand detection
        minTrackingConfidence: 0.5   // Minimum confidence for hand tracking
      });

      // Set up results callback
      this.hands.onResults(this.handleResults.bind(this));

      // Initialize camera
      this.camera = new Camera(videoElement, {
        onFrame: async () => {
          if (this.isActive) {
            await this.hands.send({ image: videoElement });
          }
        },
        width: 640,
        height: 480
      });

      this.isInitialized = true;
      console.log('MediaPipe Hands initialized successfully');
      return true;
    } catch (error) {
      console.error('Failed to initialize MediaPipe Hands:', error);
      throw new Error(`MediaPipe initialization failed: ${error.message}`);
    }
  }

  /**
   * Handle MediaPipe Hands results
   * @param {Object} results - MediaPipe detection results
   */
  handleResults(results) {
    // Clear canvas
    this.canvasCtx.save();
    this.canvasCtx.clearRect(0, 0, this.canvasElement.width, this.canvasElement.height);
    
    // Draw the video frame
    this.canvasCtx.drawImage(results.image, 0, 0, this.canvasElement.width, this.canvasElement.height);

    // Process detected hands
    if (results.multiHandLandmarks && results.multiHandedness) {
      const processedHands = [];

      for (let i = 0; i < results.multiHandLandmarks.length; i++) {
        const landmarks = results.multiHandLandmarks[i];
        const handedness = results.multiHandedness[i];
        
        // Draw hand landmarks and connections
        this.drawHandAnnotations(landmarks, handedness);
        
        // Process landmarks for gesture recognition
        const processedLandmarks = this.processLandmarks(landmarks);
        
        processedHands.push({
          landmarks: processedLandmarks,
          rawLandmarks: landmarks,
          handedness: handedness.label, // 'Left' or 'Right'
          confidence: handedness.score
        });
      }

      // Call the results callback with processed data
      if (this.onResults) {
        this.onResults({
          hands: processedHands,
          timestamp: Date.now(),
          imageWidth: results.image.width,
          imageHeight: results.image.height
        });
      }
    } else {
      // No hands detected
      if (this.onResults) {
        this.onResults({
          hands: [],
          timestamp: Date.now(),
          imageWidth: results.image.width,
          imageHeight: results.image.height
        });
      }
    }

    this.canvasCtx.restore();
  }

  /**
   * Draw hand landmarks and connections on canvas
   * @param {Array} landmarks - Hand landmarks
   * @param {Object} handedness - Hand classification (left/right)
   */
  drawHandAnnotations(landmarks, handedness) {
    // Set colors based on hand
    const isRightHand = handedness.label === 'Right';
    const landmarkColor = isRightHand ? '#FF0000' : '#0000FF'; // Red for right, blue for left
    const connectionColor = isRightHand ? '#CC0000' : '#0000CC';

    // Draw hand connections
    drawConnectors(this.canvasCtx, landmarks, HAND_CONNECTIONS, {
      color: connectionColor,
      lineWidth: 2
    });

    // Draw landmarks
    drawLandmarks(this.canvasCtx, landmarks, {
      color: landmarkColor,
      lineWidth: 1,
      radius: 3
    });

    // Draw hand label
    if (landmarks.length > 0) {
      const wrist = landmarks[0];
      this.canvasCtx.fillStyle = landmarkColor;
      this.canvasCtx.font = '16px Arial';
      this.canvasCtx.fillText(
        `${handedness.label} (${(handedness.score * 100).toFixed(1)}%)`,
        wrist.x * this.canvasElement.width,
        wrist.y * this.canvasElement.height - 10
      );
    }
  }

  /**
   * Process raw landmarks for gesture recognition
   * Normalizes coordinates and extracts key features
   * @param {Array} rawLandmarks - Raw MediaPipe landmarks
   * @returns {Object} Processed landmark data
   */
  processLandmarks(rawLandmarks) {
    // Convert to normalized coordinates relative to wrist (landmark 0)
    const wrist = rawLandmarks[0];
    const normalizedLandmarks = rawLandmarks.map(landmark => ({
      x: landmark.x - wrist.x,
      y: landmark.y - wrist.y,
      z: landmark.z - wrist.z,
      visibility: landmark.visibility || 1.0
    }));

    // Calculate bounding box
    const xs = rawLandmarks.map(l => l.x);
    const ys = rawLandmarks.map(l => l.y);
    const boundingBox = {
      minX: Math.min(...xs),
      maxX: Math.max(...xs),
      minY: Math.min(...ys),
      maxY: Math.max(...ys),
      width: Math.max(...xs) - Math.min(...xs),
      height: Math.max(...ys) - Math.min(...ys)
    };

    // Calculate hand center
    const center = {
      x: (boundingBox.minX + boundingBox.maxX) / 2,
      y: (boundingBox.minY + boundingBox.maxY) / 2
    };

    return {
      normalized: normalizedLandmarks,
      raw: rawLandmarks,
      boundingBox,
      center,
      wrist: wrist
    };
  }

  /**
   * Start camera and hand detection
   */
  async start() {
    if (!this.isInitialized) {
      throw new Error('MediaPipe Hands not initialized. Call initialize() first.');
    }

    try {
      this.isActive = true;
      await this.camera.start();
      console.log('MediaPipe Hands detection started');
    } catch (error) {
      this.isActive = false;
      console.error('Failed to start MediaPipe Hands:', error);
      throw new Error(`Failed to start camera: ${error.message}`);
    }
  }

  /**
   * Stop camera and hand detection
   */
  stop() {
    if (this.camera) {
      this.isActive = false;
      this.camera.stop();
      console.log('MediaPipe Hands detection stopped');
    }
  }

  /**
   * Update MediaPipe configuration
   * @param {Object} options - Configuration options
   */
  updateConfig(options) {
    if (this.hands) {
      this.hands.setOptions(options);
      console.log('MediaPipe Hands configuration updated:', options);
    }
  }

  /**
   * Get current configuration
   * @returns {Object} Current configuration
   */
  getConfig() {
    return {
      maxNumHands: 2,
      modelComplexity: 1,
      minDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5,
      isInitialized: this.isInitialized,
      isActive: this.isActive
    };
  }

  /**
   * Clean up resources
   */
  cleanup() {
    this.stop();
    this.hands = null;
    this.camera = null;
    this.videoElement = null;
    this.canvasElement = null;
    this.canvasCtx = null;
    this.onResults = null;
    this.isInitialized = false;
    this.isActive = false;
    console.log('MediaPipe Hands resources cleaned up');
  }
}

export default MediaPipeHandsManager;