import crypto from 'crypto';

const base64url = (input) => Buffer.from(input).toString('base64url');

const signingSecret = () =>
  process.env.QR_SIGNING_SECRET ||
  process.env.JWT_SECRET ||
  'smartattend_super_secret_jwt_token_key_12345';

const sign = (payload) =>
  crypto.createHmac('sha256', signingSecret()).update(payload).digest('base64url');

export const createQrToken = ({
  sessionId,
  subjectId,
  teacherId,
  ttlSeconds = 30,
  nonce = crypto.randomBytes(16).toString('hex')
}) => {
  const issuedAt = Date.now();
  const expiresAt = issuedAt + Number(ttlSeconds) * 1000;
  const payload = {
    sessionId: sessionId.toString(),
    subjectId: subjectId.toString(),
    teacherId: teacherId.toString(),
    issuedAt,
    expiresAt,
    nonce
  };
  const encodedPayload = base64url(JSON.stringify(payload));
  return `${encodedPayload}.${sign(encodedPayload)}`;
};

export const verifyQrToken = (token) => {
  if (!token || typeof token !== 'string' || !token.includes('.')) {
    return { ok: false, code: 'INVALID_QR', message: 'Invalid attendance QR.' };
  }

  const [encodedPayload, signature] = token.split('.');
  const expectedSignature = sign(encodedPayload);

  try {
    if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature))) {
      return { ok: false, code: 'INVALID_QR', message: 'Invalid attendance QR.' };
    }
  } catch {
    return { ok: false, code: 'INVALID_QR', message: 'Invalid attendance QR.' };
  }

  try {
    const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
    const now = Date.now();

    if (!payload.sessionId || !payload.subjectId || !payload.teacherId || !payload.nonce) {
      return { ok: false, code: 'INVALID_QR', message: 'Invalid attendance QR payload.' };
    }

    if (now > Number(payload.expiresAt)) {
      return { ok: false, code: 'QR_EXPIRED', message: 'QR expired. Please scan the latest code.' };
    }

    if (Number(payload.issuedAt) > now + 5000) {
      return { ok: false, code: 'INVALID_QR', message: 'Invalid QR issue time.' };
    }

    return { ok: true, payload };
  } catch {
    return { ok: false, code: 'INVALID_QR', message: 'Invalid attendance QR.' };
  }
};
