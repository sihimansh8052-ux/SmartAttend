import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { ImageUp, RefreshCw, RotateCcw } from 'lucide-react';

const scannerId = 'smartattend-qr-scanner';

const QRScanner = ({ onDetected, disabled = false }) => {
  const html5Ref = useRef(null);
  const detectedRef = useRef(false);
  const fileInputRef = useRef(null);
  const [cameras, setCameras] = useState([]);
  const [cameraId, setCameraId] = useState('');
  const [status, setStatus] = useState('Initializing camera...');
  const [error, setError] = useState('');

  const stopScanner = async () => {
    if (html5Ref.current?.isScanning) {
      await html5Ref.current.stop();
    }
  };

  const startScanner = async (targetCameraId = cameraId) => {
    setError('');
    setStatus('Initializing camera...');
    detectedRef.current = false;

    try {
      if (!window.isSecureContext && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
        throw new Error('Camera requires HTTPS or localhost.');
      }

      if (!html5Ref.current) {
        html5Ref.current = new Html5Qrcode(scannerId);
      } else {
        await stopScanner();
      }

      const devices = await Html5Qrcode.getCameras();
      if (!devices.length) {
        throw new Error('No camera found on this device.');
      }

      setCameras(devices);
      const preferred =
        targetCameraId ||
        devices.find((device) => /back|rear|environment/i.test(device.label))?.id ||
        devices[0].id;
      setCameraId(preferred);
      setStatus('Camera ready. Searching for QR...');

      const width = Math.min(250, Math.floor(window.innerWidth * 0.72));
      await html5Ref.current.start(
        { deviceId: { exact: preferred } },
        {
          fps: 12,
          qrbox: { width, height: width },
          aspectRatio: 1
        },
        async (decodedText) => {
          if (detectedRef.current || disabled) return;
          detectedRef.current = true;
          setStatus('QR detected. Validating...');
          await stopScanner();
          onDetected(decodedText);
        }
      );
    } catch (err) {
      console.error('QR scanner error:', err);
      setError(err.message || 'Camera unavailable. Please retry.');
      setStatus('Camera error');
    }
  };

  useEffect(() => {
    startScanner();
    return () => {
      stopScanner().catch(() => {});
    };
  }, []);

  const handleCameraChange = (event) => {
    const nextId = event.target.value;
    setCameraId(nextId);
    startScanner(nextId);
  };

  const handleUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      setStatus('Reading uploaded QR...');
      if (!html5Ref.current) {
        html5Ref.current = new Html5Qrcode(scannerId);
      }
      const decodedText = await html5Ref.current.scanFile(file, true);
      setStatus('QR detected. Validating...');
      onDetected(decodedText);
    } catch (err) {
      setError('QR not readable from this image. Try a clearer screenshot.');
      setStatus('QR not readable');
    } finally {
      event.target.value = '';
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
        <div id={scannerId} className="min-h-[260px] overflow-hidden rounded-lg" />
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-center">
        <p className="text-xs font-semibold text-sky-300">{status}</p>
        {error && <p className="mt-1 text-xs text-rose-400">{error}</p>}
      </div>

      {cameras.length > 1 && (
        <select
          value={cameraId}
          onChange={handleCameraChange}
          className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none"
        >
          {cameras.map((camera) => (
            <option key={camera.id} value={camera.id}>
              {camera.label || `Camera ${camera.id.slice(0, 6)}`}
            </option>
          ))}
        </select>
      )}

      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => startScanner(cameraId)}
          className="flex items-center justify-center gap-1 rounded-xl border border-slate-800 bg-slate-900 px-2 py-2 text-xs font-semibold text-slate-200"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Retry
        </button>
        <button
          type="button"
          onClick={() => {
            const currentIndex = cameras.findIndex((camera) => camera.id === cameraId);
            const next = cameras[(currentIndex + 1) % cameras.length];
            if (next) startScanner(next.id);
          }}
          disabled={cameras.length < 2}
          className="flex items-center justify-center gap-1 rounded-xl border border-slate-800 bg-slate-900 px-2 py-2 text-xs font-semibold text-slate-200 disabled:opacity-40"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Switch
        </button>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center justify-center gap-1 rounded-xl border border-slate-800 bg-slate-900 px-2 py-2 text-xs font-semibold text-slate-200"
        >
          <ImageUp className="h-3.5 w-3.5" /> Upload
        </button>
      </div>

      <input ref={fileInputRef} type="file" accept="image/*" onChange={handleUpload} className="hidden" />
    </div>
  );
};

export default QRScanner;
