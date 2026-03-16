import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Camera, Eye, EyeOff, AlertTriangle, Shield } from 'lucide-react';

export default function ProctorMonitor({ isActive, onViolation }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const detectorRef = useRef(null);
  const intervalRef = useRef(null);
  const cooldownRef = useRef(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  const [faceDetected, setFaceDetected] = useState(true);
  const [minimized, setMinimized] = useState(false);

  // Start camera
  useEffect(() => {
    if (!isActive) return;

    let cancelled = false;

    const startCamera = async () => {
      try {
        // Enumerate devices to find the laptop's built-in webcam
        // and avoid virtual/phone cameras (DroidCam, Iriun, EpocCam, etc.)
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoDevices = devices.filter(d => d.kind === 'videoinput');

        // Keywords that indicate a virtual or phone-based camera
        const virtualKeywords = [
          'droidcam', 'iriun', 'epoccam', 'ivcam', 'camo',
          'obs', 'virtual', 'snap camera', 'xsplit', 'manycam',
          'phone', 'android', 'iphone'
        ];

        // Find the first non-virtual camera (likely the laptop webcam)
        const laptopCam = videoDevices.find(d => {
          const label = (d.label || '').toLowerCase();
          return !virtualKeywords.some(kw => label.includes(kw));
        });

        let videoConstraints;
        if (laptopCam && laptopCam.deviceId) {
          // Use the specific laptop webcam by deviceId
          videoConstraints = { deviceId: { exact: laptopCam.deviceId } };
          console.log('Proctor: Using laptop webcam:', laptopCam.label);
        } else {
          // Fallback: prefer front-facing / built-in camera
          videoConstraints = { facingMode: 'user' };
          console.log('Proctor: Using facingMode "user" fallback');
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: false
        });
        if (cancelled) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          // Use onloadedmetadata to ensure video is ready before playing
          videoRef.current.onloadedmetadata = () => {
            if (!cancelled && videoRef.current) {
              videoRef.current.play()
                .then(() => setCameraReady(true))
                .catch(err => {
                  console.warn('Video play failed, retrying...', err);
                  // Retry once after a short delay
                  setTimeout(() => {
                    if (videoRef.current && !cancelled) {
                      videoRef.current.play()
                        .then(() => setCameraReady(true))
                        .catch(() => setCameraError(true));
                    }
                  }, 500);
                });
            }
          };
        }
      } catch (err) {
        console.error('Camera access error:', err);
        if (err.name === 'NotAllowedError') {
          console.log('User denied camera access');
        } else if (err.name === 'NotFoundError') {
          console.log('No camera device found');
        }
        setCameraError(true);
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.onloadedmetadata = null;
      }
      setCameraReady(false);
    };
  }, [isActive]);

  // Initialize face detector
  useEffect(() => {
    if (typeof window.FaceDetector !== 'undefined') {
      try {
        detectorRef.current = new window.FaceDetector({ fastMode: true, maxDetectedFaces: 1 });
        console.log('FaceDetector API available');
      } catch (e) {
        console.log('FaceDetector failed to init, using brightness fallback');
        detectorRef.current = null;
      }
    } else {
      console.log('FaceDetector API not available, using brightness fallback');
    }
  }, []);

  // Trigger a violation with cooldown (prevent spam)
  const triggerViolation = useCallback((type) => {
    if (cooldownRef.current) return;
    cooldownRef.current = true;
    onViolation(type);
    // Long cooldown to prevent spamming the user
    setTimeout(() => { cooldownRef.current = false; }, 6000);
  }, [onViolation]);

  // Face detection loop — detects head turning via skin-tone analysis
  useEffect(() => {
    if (!isActive || !cameraReady) return;

    let noFaceCount = 0;
    let baselineSkinRatio = null; // calibrated on first good frame
    // 2 consecutive misses at 2s = ~4 seconds of turned head triggers warning
    const MISS_THRESHOLD = 2;

    // Check if a pixel is skin-colored (RGB-based skin detection)
    const isSkinPixel = (r, g, b) => {
      // Rule-based skin detection using RGB ranges
      // Works for a wide range of skin tones
      return (
        r > 80 && g > 40 && b > 20 &&
        r > g && r > b &&
        (r - g) > 15 &&
        Math.abs(r - g) < 120 &&
        r - b > 15
      );
    };

    const detectFace = async () => {
      if (!videoRef.current || videoRef.current.readyState < 2) return;

      try {
        if (detectorRef.current) {
          // Use browser FaceDetector API if available
          const faces = await detectorRef.current.detect(videoRef.current);
          if (faces.length === 0) {
            noFaceCount++;
            if (noFaceCount >= 1) setFaceDetected(false);
            if (noFaceCount >= MISS_THRESHOLD) {
              triggerViolation('face_away');
              noFaceCount = 0;
            }
          } else {
            noFaceCount = 0;
            setFaceDetected(true);
          }
        } else {
          // Fallback: Skin-tone detection — detects when face turns away
          const canvas = canvasRef.current;
          if (!canvas) return;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          canvas.width = 160;
          canvas.height = 120;
          ctx.drawImage(videoRef.current, 0, 0, 160, 120);

          // Analyze center region where face normally is
          const centerData = ctx.getImageData(30, 20, 100, 80).data;
          const totalPixels = centerData.length / 4;
          let skinPixels = 0;

          for (let i = 0; i < centerData.length; i += 4) {
            if (isSkinPixel(centerData[i], centerData[i+1], centerData[i+2])) {
              skinPixels++;
            }
          }

          const skinRatio = skinPixels / totalPixels;

          // Calibrate baseline from first good frame (face looking at screen)
          if (baselineSkinRatio === null && skinRatio > 0.1) {
            baselineSkinRatio = skinRatio;
            console.log(`Proctor calibrated: baseline skin ratio = ${(baselineSkinRatio * 100).toFixed(1)}%`);
          }

          // Determine if face is present:
          // - If we have a baseline, face is gone when skin drops below 40% of baseline
          // - If no baseline yet, use absolute threshold
          const threshold = baselineSkinRatio 
            ? baselineSkinRatio * 0.4  
            : 0.05;

          if (skinRatio < threshold) {
            noFaceCount++;
            if (noFaceCount >= 1) setFaceDetected(false);
            if (noFaceCount >= MISS_THRESHOLD) {
              triggerViolation('face_away');
              noFaceCount = 0;
            }
          } else {
            noFaceCount = 0;
            setFaceDetected(true);
          }
        }
      } catch (e) {
        // Silently fail — don't punish users for detection errors
      }
    };

    // Check every 2 seconds
    intervalRef.current = setInterval(detectFace, 2000);
    return () => clearInterval(intervalRef.current);
  }, [isActive, cameraReady, triggerViolation]);

  // Tab switch detection ONLY (removed window blur — too sensitive)
  useEffect(() => {
    if (!isActive) return;

    const handleVisibility = () => {
      if (document.hidden) {
        triggerViolation('tab_switch');
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isActive, triggerViolation]);

  if (!isActive) return null;

  return (
    <>
      {/* Camera PiP */}
      <div
        className={`fixed z-50 transition-all duration-300 ${
          minimized ? 'bottom-4 left-4 w-12 h-12' : 'bottom-4 left-4 w-48 h-36'
        }`}
      >
        <div className={`relative w-full h-full rounded-xl overflow-hidden border-2 shadow-2xl ${
          !faceDetected
            ? 'border-red-500 shadow-red-500/50'
            : 'border-[#39ff14]/50 shadow-[#39ff14]/20'
        } transition-colors duration-300`}>

          {/* Minimized state */}
          {minimized ? (
            <button
              onClick={() => setMinimized(false)}
              className="w-full h-full bg-gray-900 flex items-center justify-center hover:bg-gray-800 transition-colors"
            >
              <Camera size={20} className={faceDetected ? 'text-[#39ff14]' : 'text-red-500'} />
            </button>
          ) : (
            <>
              {/* Video feed — autoPlay + playsInline for maximum browser compatibility */}
              <video
                ref={videoRef}
                className="w-full h-full object-cover bg-gray-900 transform scale-x-[-1]"
                autoPlay
                muted
                playsInline
              />

              {/* Camera error state */}
              {cameraError && (
                <div className="absolute inset-0 bg-gray-900 flex flex-col items-center justify-center text-center p-2">
                  <EyeOff size={20} className="text-red-500 mb-1" />
                  <span className="text-[10px] text-red-400 font-bold">Camera Blocked</span>
                  <span className="text-[8px] text-gray-500 mt-0.5">Allow camera in browser</span>
                </div>
              )}

              {/* Face status indicator */}
              <div className={`absolute top-1.5 left-1.5 flex items-center px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                faceDetected
                  ? 'bg-[#39ff14]/20 text-[#39ff14]'
                  : 'bg-red-500/20 text-red-400 animate-pulse'
              }`}>
                {faceDetected ? (
                  <><Eye size={10} className="mr-0.5" /> Active</>
                ) : (
                  <><EyeOff size={10} className="mr-0.5" /> Look Here!</>
                )}
              </div>

              {/* Recording dot */}
              <div className="absolute top-1.5 right-1.5 flex items-center space-x-1">
                <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                <span className="text-[9px] text-red-400 font-bold">REC</span>
              </div>

              {/* Minimize button */}
              <button
                onClick={() => setMinimized(true)}
                className="absolute bottom-1 right-1 p-1 bg-black/50 rounded hover:bg-black/70 transition-colors"
              >
                <span className="text-white text-[10px]">—</span>
              </button>

              {/* Proctored label */}
              <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent py-1 px-2">
                <div className="flex items-center text-[9px] text-gray-300 font-bold tracking-wider">
                  <Shield size={9} className="mr-1 text-[#00e5ff]" /> PROCTORED
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Hidden canvas for fallback detection */}
      <canvas ref={canvasRef} className="hidden" />
    </>
  );
}
