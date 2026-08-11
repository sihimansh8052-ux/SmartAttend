import { distanceInMeters, isValidLatitude, isValidLongitude } from '../utils/haversine.js';

const MAX_LOCATION_AGE_MS = 60 * 1000;
const DEFAULT_MAX_ACCURACY_METERS = 100;

export const validateLocationEvidence = ({
  session,
  latitude,
  longitude,
  accuracy,
  timestamp
}) => {
  if (!session.location?.latitude || !session.location?.longitude) {
    return {
      ok: false,
      status: 403,
      code: 'SESSION_LOCATION_MISSING',
      message: 'Attendance location is not configured for this session.'
    };
  }

  const studentLatitude = Number(latitude);
  const studentLongitude = Number(longitude);
  const studentAccuracy = Number(accuracy);
  const locationTimestamp = timestamp ? new Date(timestamp) : null;
  const maxAccuracy = Number(process.env.MAX_GPS_ACCURACY_METERS || DEFAULT_MAX_ACCURACY_METERS);

  if (!isValidLatitude(studentLatitude) || !isValidLongitude(studentLongitude)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_LOCATION',
      message: 'Valid latitude and longitude are required.'
    };
  }

  if (!Number.isFinite(studentAccuracy) || studentAccuracy <= 0) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_LOCATION_ACCURACY',
      message: 'Valid GPS accuracy is required.'
    };
  }

  if (studentAccuracy > maxAccuracy) {
    return {
      ok: false,
      status: 403,
      code: 'LOW_GPS_ACCURACY',
      message: 'Location accuracy is too low. Move near a window or enable precise location.',
      details: { accuracy: Math.round(studentAccuracy), maxAccuracy }
    };
  }

  if (!locationTimestamp || Number.isNaN(locationTimestamp.getTime())) {
    return {
      ok: false,
      status: 400,
      code: 'STALE_LOCATION',
      message: 'Fresh location timestamp is required.'
    };
  }

  const ageMs = Date.now() - locationTimestamp.getTime();
  if (ageMs < 0 || ageMs > MAX_LOCATION_AGE_MS) {
    return {
      ok: false,
      status: 403,
      code: 'STALE_LOCATION',
      message: 'Location reading is stale. Please retry location verification.',
      details: { ageSeconds: Math.max(0, Math.round(ageMs / 1000)) }
    };
  }

  const distance = distanceInMeters(
    session.location.latitude,
    session.location.longitude,
    studentLatitude,
    studentLongitude
  );
  const allowedRadius = Number(session.allowedRadiusMeters || 50);

  if (distance > allowedRadius) {
    return {
      ok: false,
      status: 403,
      code: 'OUTSIDE_GEOFENCE',
      message: `You are ${Math.round(distance)} meters away. Required distance is within ${allowedRadius} meters.`,
      details: { distance: Math.round(distance), allowedRadius }
    };
  }

  return {
    ok: true,
    distanceMeters: Math.round(distance),
    studentLatitude,
    studentLongitude,
    studentAccuracy,
    locationRiskScore: studentAccuracy > 50 ? 20 : 0
  };
};
