/**
 * TensorFlow.js Gesture Classification Utility
 * Handles gesture recognition using machine learning models
 */

import * as tf from '@tensorflow/tfjs';

class GestureClassifier {
  constructor() {
    this.model = null;
    this.isLoaded = false;
    this.isTraining = false;
    this.gestureLabels = [];
    this.modelConfig = {
      inputShape: [63], // 21 landmarks * 3 coordinates (x, y, z)
      hiddenLayers: [128, 64, 32],
      outputClasses: 16, // Number of gesture classes
      learningRate: 0.001,
      batchSize: 32,
      epochs: 50
    };
  }

  /**
   * Initialize TensorFlow.js and create/load model
   */
  async initialize() {
    try {
      // Set TensorFlow.js backend
      await tf.ready();
      console.log('TensorFlow.js backend:', tf.getBackend());

      // Try to load existing model first
      const modelLoaded = await this.loadModel();
      
      if (!modelLoaded) {
        // Create new model if none exists
        this.createModel();
      }

      this.isLoaded = true;
      console.log('Gesture classifier initialized successfully');
      return true;
    } catch (error) {
      console.error('Failed to initialize gesture classifier:', error);
      throw new Error(`Gesture classifier initialization failed: ${error.message}`);
    }
  }

  /**
   * Create a new neural network model for gesture classification
   */
  createModel() {
    const model = tf.sequential();

    // Input layer
    model.add(tf.layers.dense({
      inputShape: this.modelConfig.inputShape,
      units: this.modelConfig.hiddenLayers[0],
      activation: 'relu',
      name: 'input_layer'
    }));

    // Add dropout for regularization
    model.add(tf.layers.dropout({ rate: 0.2 }));

    // Hidden layers
    this.modelConfig.hiddenLayers.slice(1).forEach((units, index) => {
      model.add(tf.layers.dense({
        units: units,
        activation: 'relu',
        name: `hidden_layer_${index + 1}`
      }));
      model.add(tf.layers.dropout({ rate: 0.2 }));
    });

    // Output layer
    model.add(tf.layers.dense({
      units: this.modelConfig.outputClasses,
      activation: 'softmax',
      name: 'output_layer'
    }));

    // Compile model
    model.compile({
      optimizer: tf.train.adam(this.modelConfig.learningRate),
      loss: 'categoricalCrossentropy',
      metrics: ['accuracy']
    });

    this.model = model;
    console.log('New gesture classification model created');
    console.log('Model summary:', model.summary());
  }

  /**
   * Load pre-trained model from storage
   */
  async loadModel() {
    try {
      // Try to load from IndexedDB first
      const modelUrl = 'indexeddb://gesture-classifier-model';
      this.model = await tf.loadLayersModel(modelUrl);
      console.log('Loaded existing model from IndexedDB');
      return true;
    } catch (error) {
      console.log('No existing model found, will create new one');
      return false;
    }
  }

  /**
   * Save model to IndexedDB
   */
  async saveModel() {
    if (!this.model) {
      throw new Error('No model to save');
    }

    try {
      const saveUrl = 'indexeddb://gesture-classifier-model';
      await this.model.save(saveUrl);
      console.log('Model saved to IndexedDB');
    } catch (error) {
      console.error('Failed to save model:', error);
      throw error;
    }
  }

  /**
   * Prepare gesture data for training/prediction
   * @param {Array} gestureData - Array of gesture samples
   * @returns {Object} Prepared tensors and labels
   */
  prepareTrainingData(gestureData) {
    const features = [];
    const labels = [];
    const labelMap = new Map();
    let labelIndex = 0;

    // Create label mapping
    gestureData.forEach(sample => {
      if (!labelMap.has(sample.label)) {
        labelMap.set(sample.label, labelIndex++);
      }
    });

    this.gestureLabels = Array.from(labelMap.keys());

    // Extract features and encode labels
    gestureData.forEach(sample => {
      if (sample.hands && sample.hands.length > 0) {
        // Use the first hand for now (can be extended for multi-hand gestures)
        const hand = sample.hands[0];
        
        if (hand.features && hand.features.coordinates) {
          features.push(hand.features.coordinates);
          
          // One-hot encode labels
          const oneHot = new Array(this.modelConfig.outputClasses).fill(0);
          const labelIdx = labelMap.get(sample.label);
          if (labelIdx < this.modelConfig.outputClasses) {
            oneHot[labelIdx] = 1;
          }
          labels.push(oneHot);
        }
      }
    });

    return {
      features: tf.tensor2d(features),
      labels: tf.tensor2d(labels),
      labelMap: labelMap,
      sampleCount: features.length
    };
  }

  /**
   * Train the model with gesture data
   * @param {Array} gestureData - Training data
   * @param {Function} onProgress - Progress callback
   */
  async trainModel(gestureData, onProgress = null) {
    if (!this.model) {
      throw new Error('Model not initialized');
    }

    if (gestureData.length < 10) {
      throw new Error('Need at least 10 gesture samples for training');
    }

    this.isTraining = true;

    try {
      const { features, labels, labelMap, sampleCount } = this.prepareTrainingData(gestureData);
      
      console.log(`Training with ${sampleCount} samples across ${labelMap.size} gesture classes`);

      // Split data into training and validation sets
      const splitIndex = Math.floor(sampleCount * 0.8);
      
      const trainFeatures = features.slice([0, 0], [splitIndex, -1]);
      const trainLabels = labels.slice([0, 0], [splitIndex, -1]);
      const valFeatures = features.slice([splitIndex, 0], [-1, -1]);
      const valLabels = labels.slice([splitIndex, 0], [-1, -1]);

      // Training configuration
      const trainConfig = {
        epochs: this.modelConfig.epochs,
        batchSize: this.modelConfig.batchSize,
        validationData: [valFeatures, valLabels],
        shuffle: true,
        callbacks: {
          onEpochEnd: (epoch, logs) => {
            if (onProgress) {
              onProgress({
                epoch: epoch + 1,
                totalEpochs: this.modelConfig.epochs,
                loss: logs.loss,
                accuracy: logs.acc,
                valLoss: logs.val_loss,
                valAccuracy: logs.val_acc
              });
            }
          }
        }
      };

      // Train the model
      const history = await this.model.fit(trainFeatures, trainLabels, trainConfig);

      // Save the trained model
      await this.saveModel();

      // Clean up tensors
      features.dispose();
      labels.dispose();
      trainFeatures.dispose();
      trainLabels.dispose();
      valFeatures.dispose();
      valLabels.dispose();

      console.log('Model training completed successfully');
      return history;

    } catch (error) {
      console.error('Training failed:', error);
      throw error;
    } finally {
      this.isTraining = false;
    }
  }

  /**
   * Predict gesture from landmark data
   * @param {Array} landmarkData - Normalized landmark coordinates
   * @returns {Object} Prediction results with confidence scores
   */
  async predictGesture(landmarkData) {
    if (!this.model || !this.isLoaded) {
      throw new Error('Model not loaded');
    }

    if (!landmarkData || landmarkData.length !== 63) {
      throw new Error('Invalid landmark data - expected 63 coordinates');
    }

    try {
      // Create tensor from landmark data
      const inputTensor = tf.tensor2d([landmarkData]);
      
      // Make prediction
      const prediction = this.model.predict(inputTensor);
      const probabilities = await prediction.data();
      
      // Get top predictions
      const results = Array.from(probabilities)
        .map((confidence, index) => ({
          label: this.gestureLabels[index] || `gesture_${index}`,
          confidence: confidence,
          index: index
        }))
        .sort((a, b) => b.confidence - a.confidence)
        .slice(0, 3); // Top 3 predictions

      // Clean up tensors
      inputTensor.dispose();
      prediction.dispose();

      return {
        predictions: results,
        topPrediction: results[0],
        timestamp: Date.now()
      };

    } catch (error) {
      console.error('Prediction failed:', error);
      throw error;
    }
  }

  /**
   * Predict gesture from MediaPipe hand data
   * @param {Object} handData - Hand data from MediaPipe
   * @returns {Object} Prediction results
   */
  async predictFromHandData(handData) {
    if (!handData || !handData.features || !handData.features.coordinates) {
      throw new Error('Invalid hand data for prediction');
    }

    return await this.predictGesture(handData.features.coordinates);
  }

  /**
   * Evaluate model performance on test data
   * @param {Array} testData - Test gesture data
   * @returns {Object} Evaluation metrics
   */
  async evaluateModel(testData) {
    if (!this.model || !this.isLoaded) {
      throw new Error('Model not loaded');
    }

    const { features, labels } = this.prepareTrainingData(testData);
    
    try {
      const evaluation = await this.model.evaluate(features, labels);
      const [loss, accuracy] = await Promise.all([
        evaluation[0].data(),
        evaluation[1].data()
      ]);

      // Clean up tensors
      features.dispose();
      labels.dispose();
      evaluation[0].dispose();
      evaluation[1].dispose();

      return {
        loss: loss[0],
        accuracy: accuracy[0],
        sampleCount: testData.length
      };

    } catch (error) {
      console.error('Model evaluation failed:', error);
      throw error;
    }
  }

  /**
   * Get model information and statistics
   * @returns {Object} Model info
   */
  getModelInfo() {
    return {
      isLoaded: this.isLoaded,
      isTraining: this.isTraining,
      gestureLabels: this.gestureLabels,
      modelConfig: this.modelConfig,
      totalParams: this.model ? this.model.countParams() : 0,
      backend: tf.getBackend(),
      memoryInfo: tf.memory()
    };
  }

  /**
   * Clean up resources
   */
  dispose() {
    if (this.model) {
      this.model.dispose();
      this.model = null;
    }
    this.isLoaded = false;
    this.isTraining = false;
    this.gestureLabels = [];
    console.log('Gesture classifier disposed');
  }
}

// Export singleton instance
const gestureClassifier = new GestureClassifier();
export default gestureClassifier;

// Export utility functions
export {
  GestureClassifier
};