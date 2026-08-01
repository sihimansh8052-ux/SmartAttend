import React, { useRef, useEffect, useState } from 'react';
import { Camera, RefreshCw, CheckCircle, AlertTriangle, Play, Square } from 'lucide-react';

const CameraCapture = ({ mode = 'scanner', onComplete, onScan, targetCount = 10, intervalMs = 1500 }) => {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const intervalRef = useRef(null);

  const [isActive, setIsActive] = useState(false);
  const [error, setError] = useState('');
  const [capturedImages, setCapturedImages] = useState([]);
  const [statusText, setStatusText] = useState('Camera off');
  const [isCapturingSeq, setIsCapturingSeq] = useState(false);

  // Initialize camera stream
  const startCamera = async () => {
    setError('');
    setStatusText('Initializing...');
    try {
      if (streamRef.current) {
        stopCamera();
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'user' }
      });
      
      videoRef.current.srcObject = stream;
      streamRef.current = stream;
      setIsActive(true);
      setStatusText('Camera active');
    } catch (err) {
      console.error('Camera Access Error:', err);
      setError('Could not access camera. Please check permissions.');
      setStatusText('Error');
    }
  };

  // Terminate camera stream
  const stopCamera = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsActive(false);
    setIsCapturingSeq(false);
    setStatusText('Camera off');
  };

  // Clean up on unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  // Capture a single base64 frame from the video element
  const captureFrame = () => {
    if (!videoRef.current || !canvasRef.current) return null;
    
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    
    // Draw current frame to hidden canvas
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    
    // Flip horizontally for natural mirror effect
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    
    // Reset transform
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    
    return canvas.toDataURL('image/jpeg', 0.85);
  };

  // Registration Mode: Auto-capture sequence of images
  const captureSequence = () => {
    if (!isActive) return;
    setIsCapturingSeq(true);
    setCapturedImages([]);
    setStatusText('Preparing sequence...');

    let count = 0;
    const tempImages = [];

    // Short delay before starting capture
    setTimeout(() => {
      intervalRef.current = setInterval(() => {
        const img = captureFrame();
        if (img) {
          tempImages.push(img);
          count++;
          setCapturedImages([...tempImages]);
          setStatusText(`Capturing sample ${count}/${targetCount}...`);
          
          if (count >= targetCount) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
            setIsCapturingSeq(false);
            setStatusText('Capture complete!');
            if (onComplete) {
              onComplete(tempImages);
            }
          }
        }
      }, 500); // Capture sample every 500ms
    }, 1000);
  };

  // Session Scanner Mode: Trigger onScan callback periodically
  const onScanRef = useRef(onScan);
  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  useEffect(() => {
    if (mode === 'scanner' && isActive) {
      intervalRef.current = setInterval(() => {
        const img = captureFrame();
        if (img && onScanRef.current) {
          onScanRef.current(img);
        }
      }, intervalMs);
    }

    return () => {
      if (mode === 'scanner' && intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [mode, isActive, intervalMs]);

  return (
    <div className="flex flex-col items-center w-full max-w-lg mx-auto bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden p-4 shadow-xl">
      {/* Video Container */}
      <div className="relative w-full aspect-video bg-slate-950 rounded-xl overflow-hidden border border-slate-800">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`w-full h-full object-cover transform -scale-x-100 ${isActive ? 'block' : 'hidden'}`}
        />
        
        {/* Mirror Canvas for frame captures */}
        <canvas ref={canvasRef} className="hidden" />

        {/* Video Overlay Scanner / Indicators */}
        {!isActive && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-slate-500">
            <Camera className="w-12 h-12 mb-3 stroke-1 text-slate-600 animate-pulse" />
            <p className="text-sm font-medium">Camera is disabled or offline</p>
            <p className="text-xs text-slate-600 mt-1">Activate the webcam to start capture operations</p>
          </div>
        )}

        {isActive && mode === 'scanner' && (
          <div className="absolute inset-0 pointer-events-none border-2 border-dashed border-sky-500/40 m-8 rounded-lg animate-pulse">
            <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-sky-400 to-transparent animate-scan" style={{
              animation: 'scan 2s linear infinite'
            }}></div>
          </div>
        )}

        {isActive && isCapturingSeq && (
          <div className="absolute inset-0 pointer-events-none border-2 border-dashed border-emerald-500/40 m-8 rounded-lg">
            <div className="absolute top-2 right-2 bg-emerald-500 text-white text-xs px-2 py-0.5 rounded font-mono animate-pulse">
              RECORDING
            </div>
          </div>
        )}

        {/* Floating status badge */}
        <div className="absolute bottom-2 left-2 flex items-center gap-1.5 bg-black/75 px-2.5 py-1 rounded-full text-[10px] font-medium tracking-wide">
          <span className={`w-2 h-2 rounded-full ${isActive ? 'bg-emerald-400 animate-ping' : 'bg-rose-400'}`}></span>
          <span className="text-slate-300 uppercase font-mono">{statusText}</span>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="flex items-center gap-2 bg-rose-950/50 border border-rose-900/50 text-rose-200 text-xs px-3 py-2 mt-3 rounded-lg w-full">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Control Buttons */}
      <div className="flex gap-3 mt-4 w-full justify-center">
        {!isActive ? (
          <button
            onClick={startCamera}
            className="flex items-center gap-2 bg-sky-600 hover:bg-sky-500 text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition duration-150 shadow-lg shadow-sky-600/20"
          >
            <Play className="w-4 h-4 fill-white" />
            Enable Camera
          </button>
        ) : (
          <div className="flex gap-2 w-full">
            <button
              onClick={stopCamera}
              className="flex-1 flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-semibold px-4 py-2.5 rounded-xl border border-slate-750 transition"
            >
              <Square className="w-4 h-4" />
              Turn Off
            </button>

            {mode === 'registration' && (
              <button
                onClick={captureSequence}
                disabled={isCapturingSeq}
                className="flex-1 flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 text-white text-sm font-semibold px-4 py-2.5 rounded-xl transition shadow-lg shadow-emerald-600/10"
              >
                <RefreshCw className={`w-4 h-4 ${isCapturingSeq ? 'animate-spin' : ''}`} />
                {isCapturingSeq ? 'Capturing...' : 'Start Capture'}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Capture Progress Tracker (Registration Mode) */}
      {mode === 'registration' && capturedImages.length > 0 && (
        <div className="w-full mt-4 bg-slate-950/50 border border-slate-800 rounded-xl p-3">
          <div className="flex justify-between items-center text-xs mb-1.5">
            <span className="font-semibold text-slate-400">Capture Samples Queue</span>
            <span className="font-mono text-emerald-400">{capturedImages.length} / {targetCount}</span>
          </div>
          {/* Progress bar */}
          <div className="w-full h-1.5 bg-slate-850 rounded-full overflow-hidden mb-3">
            <div
              className="h-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${(capturedImages.length / targetCount) * 100}%` }}
            ></div>
          </div>
          {/* Captures grid preview */}
          <div className="flex gap-1.5 overflow-x-auto pb-1 max-w-full">
            {capturedImages.map((src, i) => (
              <div key={i} className="relative w-12 aspect-square rounded-md overflow-hidden bg-slate-800 shrink-0 border border-slate-700">
                <img src={src} alt={`captured ${i}`} className="w-full h-full object-cover transform scale-x-100" />
                <div className="absolute bottom-0 right-0 bg-black/60 text-[8px] font-mono px-0.5 text-slate-400">
                  #{i+1}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default CameraCapture;
