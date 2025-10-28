import numpy as np
import pandas as pd
import json
import os
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import train_test_split
from tensorflow import keras
from tensorflow.keras import layers
import tensorflow as tf

# Set random seeds for reproducibility
np.random.seed(42)
tf.random.set_seed(42)

class GestureModelTrainer:
    def __init__(self, data_path='gesture_data.json'):
        self.data_path = data_path
        self.model = None
        self.scaler = StandardScaler()
        self.gesture_labels = {}
        self.label_to_index = {}
        self.index_to_label = {}
        
    def load_data(self):
        """Load gesture data from JSON file"""
        if not os.path.exists(self.data_path):
            print(f"Data file {self.data_path} not found")
            return None, None
        
        with open(self.data_path, 'r') as f:
            data = json.load(f)
        
        X = []
        y = []
        
        for gesture_label, samples in data.items():
            if gesture_label not in self.label_to_index:
                idx = len(self.label_to_index)
                self.label_to_index[gesture_label] = idx
                self.index_to_label[idx] = gesture_label
            
            for sample in samples:
                # Flatten landmarks (21 landmarks * 3 coordinates = 63 features)
                landmarks = sample['landmarks']
                flattened = self.flatten_landmarks(landmarks)
                X.append(flattened)
                y.append(self.label_to_index[gesture_label])
        
        return np.array(X), np.array(y)
    
    def flatten_landmarks(self, landmarks):
        """Flatten landmark coordinates into a 1D array"""
        flattened = []
        for lm in landmarks:
            flattened.extend([lm['x'], lm['y'], lm['z']])
        return flattened
    
    def normalize_landmarks(self, landmarks):
        """Normalize landmarks to 0-1 range"""
        landmarks = np.array(landmarks)
        min_vals = landmarks.min(axis=0)
        max_vals = landmarks.max(axis=0)
        
        # Avoid division by zero
        range_vals = max_vals - min_vals
        range_vals[range_vals == 0] = 1
        
        normalized = (landmarks - min_vals) / range_vals
        return normalized
    
    def augment_data(self, X, y, augmentation_factor=2):
        """Augment data with noise and slight rotations"""
        X_augmented = [X]
        y_augmented = [y]
        
        for _ in range(augmentation_factor - 1):
            # Add Gaussian noise
            noise = np.random.normal(0, 0.02, X.shape)
            X_noisy = np.clip(X + noise, 0, 1)
            X_augmented.append(X_noisy)
            y_augmented.append(y)
        
        return np.vstack(X_augmented), np.hstack(y_augmented)
    
    def build_model(self, input_shape, num_classes):
        """Build neural network model"""
        model = keras.Sequential([
            layers.Input(shape=(input_shape,)),
            layers.Dense(128, activation='relu'),
            layers.Dropout(0.3),
            layers.Dense(64, activation='relu'),
            layers.Dropout(0.3),
            layers.Dense(32, activation='relu'),
            layers.Dropout(0.2),
            layers.Dense(num_classes, activation='softmax')
        ])
        
        model.compile(
            optimizer=keras.optimizers.Adam(learning_rate=0.001),
            loss='sparse_categorical_crossentropy',
            metrics=['accuracy']
        )
        
        return model
    
    def train(self, epochs=100, batch_size=32, validation_split=0.2):
        """Train the gesture recognition model"""
        print("Loading data...")
        X, y = self.load_data()
        
        if X is None:
            print("No data to train on")
            return False
        
        print(f"Loaded {len(X)} samples with {len(self.label_to_index)} gesture classes")
        
        # Normalize features
        print("Normalizing features...")
        X = self.scaler.fit_transform(X)
        
        # Augment data
        print("Augmenting data...")
        X, y = self.augment_data(X, y, augmentation_factor=2)
        
        # Split data
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.2, random_state=42, stratify=y
        )
        
        # Build model
        print("Building model...")
        num_classes = len(self.label_to_index)
        self.model = self.build_model(X.shape[1], num_classes)
        
        # Train model
        print("Training model...")
        early_stopping = keras.callbacks.EarlyStopping(
            monitor='val_loss',
            patience=10,
            restore_best_weights=True
        )
        
        history = self.model.fit(
            X_train, y_train,
            epochs=epochs,
            batch_size=batch_size,
            validation_split=validation_split,
            callbacks=[early_stopping],
            verbose=1
        )
        
        # Evaluate
        print("\nEvaluating model...")
        test_loss, test_accuracy = self.model.evaluate(X_test, y_test, verbose=0)
        print(f"Test Accuracy: {test_accuracy:.4f}")
        print(f"Test Loss: {test_loss:.4f}")
        
        return True
    
    def save_model(self, model_path='gesture_model.h5', metadata_path='model_metadata.json'):
        """Save trained model and metadata"""
        if self.model is None:
            print("No model to save")
            return False
        
        # Save model
        self.model.save(model_path)
        print(f"Model saved to {model_path}")
        
        # Save metadata
        metadata = {
            'label_to_index': self.label_to_index,
            'index_to_label': self.index_to_label,
            'scaler_mean': self.scaler.mean_.tolist(),
            'scaler_scale': self.scaler.scale_.tolist(),
        }
        
        with open(metadata_path, 'w') as f:
            json.dump(metadata, f)
        print(f"Metadata saved to {metadata_path}")
        
        return True
    
    def convert_to_tfjs(self, model_path='gesture_model.h5', output_dir='gesture_model_tfjs'):
        """Convert Keras model to TensorFlow.js format"""
        import subprocess
        
        if not os.path.exists(model_path):
            print(f"Model file {model_path} not found")
            return False
        
        try:
            subprocess.run([
                'tensorflowjs_converter',
                '--input_format', 'keras',
                model_path,
                output_dir
            ], check=True)
            print(f"Model converted to TensorFlow.js format in {output_dir}")
            return True
        except subprocess.CalledProcessError as e:
            print(f"Error converting model: {e}")
            return False

if __name__ == '__main__':
    trainer = GestureModelTrainer()
    
    # Train model
    if trainer.train(epochs=100, batch_size=32):
        # Save model
        trainer.save_model()
        
        # Convert to TensorFlow.js
        trainer.convert_to_tfjs()
