const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000';

export const verifyStudentFace = async ({ image, expectedStudentId }) => {
  if (!image) {
    return {
      ok: false,
      status: 400,
      code: 'FACE_IMAGE_REQUIRED',
      message: 'Face verification image is required.'
    };
  }

  const response = await fetch(`${AI_SERVICE_URL}/face/recognize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ image })
  });
  const data = await response.json();

  if (!response.ok || !data.success || !data.recognized) {
    return {
      ok: false,
      status: response.status || 403,
      code: data.code || 'FACE_MISMATCH',
      message: data.message || data.detail || 'Face verification failed.',
      score: data.confidence || 0
    };
  }

  if (data.studentId !== expectedStudentId) {
    return {
      ok: false,
      status: 403,
      code: 'FACE_MISMATCH',
      message: 'Face verification identity mismatch.',
      score: data.confidence || 0
    };
  }

  return {
    ok: true,
    score: data.confidence || 0,
    modelVersion: 'ai-service-v1'
  };
};
