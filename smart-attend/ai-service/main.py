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
CASCADE_PATH = os.path.join(BASE_DIR, "haarcascade_frontalface_default.xml")
FACE_SIZE = (100, 100)

face_cascade = None
if hasattr(cv2, "CascadeClassifier"):
    for cascade_path in [
        CASCADE_PATH,
        os.path.join(getattr(cv2, "data", object()).haarcascades, "haarcascade_frontalface_default.xml")
        if hasattr(cv2, "data") else None
    ]:
        if not cascade_path:
            continue
        try:
            candidate = cv2.CascadeClassifier(cascade_path)
            if not candidate.empty():
                face_cascade = candidate
                break
        except Exception as e:
            print(f"Failed to load cascade {cascade_path}: {e}")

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
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY) if len(img.shape) == 3 else img
        h, w = img.shape[:2]

        # Stored training crops are already normalized; do not crop them again.
        if h <= 160 and w <= 160:
            return cv2.equalizeHist(cv2.resize(gray, FACE_SIZE))

        equalized = cv2.equalizeHist(gray)
        faces = []
        if face_cascade is not None and not face_cascade.empty():
            faces = face_cascade.detectMultiScale(
                equalized,
                scaleFactor=1.1,
                minNeighbors=4,
                minSize=(60, 60)
            )

        if len(faces) > 0:
            x, y, fw, fh = max(faces, key=lambda rect: rect[2] * rect[3])
            pad_x = int(fw * 0.20)
            pad_y = int(fh * 0.25)
            x1 = max(0, x - pad_x)
            y1 = max(0, y - pad_y)
            x2 = min(w, x + fw + pad_x)
            y2 = min(h, y + fh + pad_y)
            cropped = equalized[y1:y2, x1:x2]
        else:
            # Camera demos are often centered; keep this fallback permissive.
            crop_h = int(h * 0.80)
            crop_w = int(w * 0.70)
            start_y = max(0, (h - crop_h) // 2)
            start_x = max(0, (w - crop_w) // 2)
            cropped = equalized[start_y:start_y + crop_h, start_x:start_x + crop_w]

        return cv2.resize(cropped, FACE_SIZE)
    except Exception as e:
        print("Face extraction error:", e)
        return None

@app.get("/health")
def health_check():
    model_loaded = os.path.exists(MODEL_PATH)
    return {
        "status": "online",
        "cascade_loaded": face_cascade is not None and not face_cascade.empty(),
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

    face_flat = face.flatten().astype(np.float32)
    
    # Vectorized Euclidean Distance calculation
    X_train = X_train.astype(np.float32)
    distances = np.sqrt(np.mean((X_train - face_flat) ** 2, axis=1))
    min_idx = np.argmin(distances)
    min_distance = float(distances[min_idx])
    matched_student_id = y_train[min_idx]

    # Convert RMS pixel difference to a practical demo confidence.
    confidence = float(max(0.0, min(100.0, 100.0 - (min_distance * 1.35))))

    # Recognition threshold
    THRESHOLD = 35.0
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
