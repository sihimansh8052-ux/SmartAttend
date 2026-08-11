export const isValidLatitude = (value) => Number.isFinite(value) && value >= -90 && value <= 90;

export const isValidLongitude = (value) => Number.isFinite(value) && value >= -180 && value <= 180;

const toRadians = (degrees) => degrees * (Math.PI / 180);

export const distanceInMeters = (teacherLatitude, teacherLongitude, studentLatitude, studentLongitude) => {
  const lat1 = Number(teacherLatitude);
  const lon1 = Number(teacherLongitude);
  const lat2 = Number(studentLatitude);
  const lon2 = Number(studentLongitude);

  if (!isValidLatitude(lat1) || !isValidLatitude(lat2) || !isValidLongitude(lon1) || !isValidLongitude(lon2)) {
    throw new Error('Invalid latitude or longitude');
  }

  const earthRadiusMeters = 6371000;
  const deltaLat = toRadians(lat2 - lat1);
  const deltaLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(deltaLon / 2) ** 2;

  return earthRadiusMeters * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};
