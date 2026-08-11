export const getCurrentLocation = () =>
  new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('Geolocation is not available on this device.'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          timestamp: new Date(position.timestamp).toISOString()
        });
      },
      (error) => {
        const messages = {
          1: 'Location permission denied. Enable location access to mark attendance.',
          2: 'Location unavailable. Check GPS/network and retry.',
          3: 'Location request timed out. Please retry.'
        };
        reject(new Error(messages[error.code] || 'Unable to read current location.'));
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      }
    );
  });
