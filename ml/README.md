# SignPlay ML Pipeline

This directory contains the machine learning pipeline for training gesture recognition models.

## Setup

1. Install Python dependencies:
\`\`\`bash
pip install -r requirements.txt
\`\`\`

2. Prepare data from the database:
\`\`\`bash
python prepare_data.py
\`\`\`

This will fetch gesture samples from the SQLite database and save them to `gesture_data.json`.

## Training

Train the gesture recognition model:
\`\`\`bash
python train_model.py
\`\`\`

This will:
- Load gesture data from `gesture_data.json`
- Normalize and augment the data
- Train a neural network model
- Save the model as `gesture_model.h5`
- Convert to TensorFlow.js format

## Model Architecture

The model uses a fully connected neural network:
- Input: 63 features (21 landmarks × 3 coordinates)
- Hidden layers: 128 → 64 → 32 neurons with ReLU activation
- Dropout: 0.3, 0.3, 0.2 for regularization
- Output: Softmax for multi-class classification

## Data Requirements

For best results, capture at least 10-20 samples per gesture class. The model will:
- Normalize landmarks to 0-1 range
- Augment data with Gaussian noise
- Apply early stopping to prevent overfitting

## Browser Inference

Use `gesture-inference.js` in the frontend to:
- Load the TensorFlow.js model
- Preprocess hand landmarks
- Make real-time predictions
- Apply smoothing for stability
