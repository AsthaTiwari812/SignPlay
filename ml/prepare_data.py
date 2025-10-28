import json
import os
from datetime import datetime
from pymongo import MongoClient

class DataPreparation:
    def __init__(self, mongodb_uri='mongodb://localhost:27017/signplay'):
        self.mongodb_uri = mongodb_uri
        self.client = None
        self.db = None
    
    def connect_db(self):
        """Connect to MongoDB database"""
        try:
            self.client = MongoClient(self.mongodb_uri)
            self.db = self.client['signplay']
            # Test connection
            self.client.admin.command('ping')
            print(f"Connected to MongoDB: {self.mongodb_uri}")
            return True
        except Exception as e:
            print(f"Database connection error: {e}")
            return False
    
    def fetch_gesture_samples(self):
        """Fetch all gesture samples from MongoDB"""
        if not self.db:
            return None
        
        gesture_collection = self.db['gesturesamples']
        documents = gesture_collection.find({})
        
        gesture_data = {}
        for doc in documents:
            label = doc.get('gestureLabel')
            landmarks = doc.get('landmarks')
            
            if label not in gesture_data:
                gesture_data[label] = []
            
            gesture_data[label].append({
                'landmarks': landmarks,
                'timestamp': doc.get('createdAt', datetime.now()).isoformat()
            })
        
        return gesture_data
    
    def save_to_json(self, data, output_path='gesture_data.json'):
        """Save gesture data to JSON file"""
        with open(output_path, 'w') as f:
            json.dump(data, f, indent=2)
        print(f"Data saved to {output_path}")
    
    def generate_report(self, data):
        """Generate data preparation report"""
        print("\n=== Data Preparation Report ===")
        print(f"Total gesture classes: {len(data)}")
        
        total_samples = 0
        for gesture_label, samples in data.items():
            count = len(samples)
            total_samples += count
            print(f"  {gesture_label}: {count} samples")
        
        print(f"Total samples: {total_samples}")
        
        if total_samples < 100:
            print("\nWarning: Less than 100 samples. Consider capturing more data for better model accuracy.")
        
        return {
            'gesture_classes': len(data),
            'total_samples': total_samples,
            'samples_per_class': {label: len(samples) for label, samples in data.items()}
        }
    
    def prepare(self):
        """Main preparation pipeline"""
        if not self.connect_db():
            return False
        
        print("Fetching gesture samples from MongoDB...")
        gesture_data = self.fetch_gesture_samples()
        
        if not gesture_data:
            print("No gesture samples found in database")
            return False
        
        print(f"Found {len(gesture_data)} gesture classes")
        
        # Save to JSON
        self.save_to_json(gesture_data)
        
        # Generate report
        self.generate_report(gesture_data)
        
        self.client.close()
        return True

if __name__ == '__main__':
    prep = DataPreparation()
    prep.prepare()
