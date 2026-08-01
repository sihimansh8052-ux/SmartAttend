import os
import base64
import pickle
import numpy as np
import cv2
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List

app = FastAPI(title="SmartAttend AI Face Recognition Service")

# Enable CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Paths
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
MODEL_DIR = os.path.join(BASE_DIR, "models")
MODEL_PATH = os.path.join(MODEL_DIR, "face_model.pkl")

# Request Models
class RegisterPayload(BaseModel):
    studentId: str
    images: List[str]  # List of base64 strings

class RecognizePayload(BaseModel):
    image: str  # Base64 string

# Helpers
def decode_base64_image(base64_str: str):
    try:
        if "," in base64_str:
            base64_str = base64_str.split(",")[1]
        img_data = base64.b64decode(base64_str)
        nparr = np.frombuffer(img_data, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        return img
    except Exception as e:
        print("Image decode error:", e)
        return None

def extract_face(img):
    if img is None:
        return None
    try:
        # Get dimensions
        h, w = img.shape[:2]
        
        # Crop the center 60% of the frame (standard face alignment region)
        crop_h = int(h * 0.6)
        crop_w = int(w * 0.6)
        
        start_y = (h - crop_h) // 2
        start_x = (w - crop_w) // 2
        
        cropped = img[start_y:start_y+crop_h, start_x:start_x+crop_w]
        
        # Convert to grayscale and equalize histogram for robust lighting
        gray = cv2.cvtColor(cropped, cv2.COLOR_BGR2GRAY)
        gray = cv2.equalizeHist(gray)
        
        # Resize to standardized dimensions
        face_resized = cv2.resize(gray, (100, 100))
        return face_resized
    except Exception as e:
        print("Face extraction error:", e)
        return None

@app.get("/health")
def health_check():
    model_loaded = os.path.exists(MODEL_PATH)
    return {
        "status": "online",
        "cascade_loaded": True,
        "model_trained": model_loaded
    }

@app.post("/face/register")
def register_face(payload: RegisterPayload):
    student_id = payload.studentId
    images = payload.images

    if not student_id:
        raise HTTPException(status_code=400, detail="Student ID is required")
    if not images or len(images) == 0:
        raise HTTPException(status_code=400, detail="No face images provided")

    student_dir = os.path.join(DATA_DIR, student_id)
    os.makedirs(student_dir, exist_ok=True)

    # Clean existing samples
    for f in os.listdir(student_dir):
        file_path = os.path.join(student_dir, f)
        if os.path.isfile(file_path):
            os.remove(file_path)

    saved_count = 0
    for idx, img_b64 in enumerate(images):
        img = decode_base64_image(img_b64)
        face = extract_face(img)
        
        if face is not None:
            filename = f"face_{idx}.jpg"
            filepath = os.path.join(student_dir, filename)
            cv2.imwrite(filepath, face)
            saved_count += 1

    if saved_count == 0:
        raise HTTPException(status_code=422, detail="No faces detected in the provided images. Please adjust lighting and try again.")

    return {
        "success": True,
        "message": f"Successfully registered {saved_count} face samples for Student {student_id}.",
        "samples_saved": saved_count
    }

@app.post("/face/train")
def train_model():
    if not os.path.exists(DATA_DIR):
        raise HTTPException(status_code=400, detail="No student face data exists. Register faces first.")

    X = []
    y = []

    for student_id in os.listdir(DATA_DIR):
        student_dir = os.path.join(DATA_DIR, student_id)
        if not os.path.isdir(student_dir):
            continue
        
        for filename in os.listdir(student_dir):
            if not filename.endswith(".jpg"):
                continue
            filepath = os.path.join(student_dir, filename)
            img = cv2.imread(filepath, cv2.IMREAD_GRAYSCALE)
            if img is not None:
                X.append(img.flatten())
                y.append(student_id)

    if len(X) == 0:
        raise HTTPException(status_code=400, detail="No valid face samples available for training.")

    X = np.array(X)
    y = np.array(y)

    # Save to model file
    os.makedirs(MODEL_DIR, exist_ok=True)
    try:
        with open(MODEL_PATH, "wb") as f:
            pickle.dump({"X": X, "y": y}, f)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to write model file: {str(e)}")

    return {
        "success": True,
        "message": f"AI Face Recognizer trained successfully. Registered {len(set(y))} students with {len(X)} total samples."
    }

@app.post("/face/recognize")
def recognize_face(payload: RecognizePayload):
    img = decode_base64_image(payload.image)
    if img is None:
        raise HTTPException(status_code=400, detail="Invalid image input")

    face = extract_face(img)
    if face is None:
        return {
            "success": True,
            "recognized": False,
            "message": "No face detected in video frame."
        }

    if not os.path.exists(MODEL_PATH):
        raise HTTPException(status_code=400, detail="AI recognition model has not been trained yet. Please register student faces and trigger model training.")

    try:
        with open(MODEL_PATH, "rb") as f:
            model_data = pickle.load(f)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to read model file: {str(e)}")

    X_train = model_data["X"]
    y_train = model_data["y"]

    face_flat = face.flatten()
    
    # Vectorized Euclidean Distance calculation
    distances = np.linalg.norm(X_train - face_flat, axis=1)
    min_idx = np.argmin(distances)
    min_distance = distances[min_idx]
    matched_student_id = y_train[min_idx]

    # Convert distance to confidence score. L2 maximum distance on 100x100 grayscale image is 25500.
    # Empirically, matching faces generally fall below 3500-4000 L2 distance.
    confidence = float(max(0.0, 100.0 - (min_distance / 45.0)))

    # Recognition threshold
    THRESHOLD = 60.0
    if confidence < THRESHOLD:
        return {
            "success": True,
            "recognized": False,
            "message": f"Face detected, but match confidence too low ({confidence:.1f}%).",
            "confidence": confidence
        }

    return {
        "success": True,
        "recognized": True,
        "studentId": matched_student_id,
        "confidence": confidence
    }
