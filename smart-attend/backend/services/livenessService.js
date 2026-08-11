export const verifyLivenessEvidence = (payload = {}) => {
  if (!payload.challenge || !payload.completedAt) {
    return {
      ok: false,
      status: 400,
      code: 'LIVENESS_REQUIRED',
      message: 'Live face verification is required.'
    };
  }

  const completedAt = new Date(payload.completedAt);
  if (Number.isNaN(completedAt.getTime()) || Date.now() - completedAt.getTime() > 60 * 1000) {
    return {
      ok: false,
      status: 403,
      code: 'LIVENESS_FAILED',
      message: 'Live face verification expired. Please retry.'
    };
  }

  return {
    ok: true,
    challenge: payload.challenge
  };
};
