import { useEffect, useRef } from 'react';
import {
  HAND_CONNECTIONS,
  interpretHandLandmarks,
  mapVideoPointToCover,
  smoothValue,
  type HandGestureState,
} from '../chemistry/handGestures';
import type { ActiveHandInput } from '../scene/LabScene3D';

export type CameraTrackerStatus = 'off' | 'loading' | 'active' | 'error';

interface CameraHandTrackerProps {
  enabled: boolean;
  handInputRef: React.MutableRefObject<ActiveHandInput>;
  onStatusChange: (status: CameraTrackerStatus, message?: string) => void;
  onGestureChange: (gesture: HandGestureState | null) => void;
}

export function CameraHandTracker({
  enabled,
  handInputRef,
  onStatusChange,
  onGestureChange,
}: CameraHandTrackerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);
  const lastGestureRef = useRef<string>('');
  const wasPinchingRef = useRef<boolean>(false);
  const smoothCursorRef = useRef({ x: 0.5, y: 0.5, tilt: 0 });

  useEffect(() => {
    if (!enabled) {
      handInputRef.current.active = false;
      onStatusChange('off');
      onGestureChange(null);
      return;
    }

    let cancelled = false;
    let stream: MediaStream | null = null;
    let rafId = 0;
    let handLandmarker: {
      detectForVideo: (video: HTMLVideoElement, nowMs: number) => {
        landmarks?: Array<Array<{ x: number; y: number; z: number }>>;
      };
      close?: () => void;
    } | null = null;

    const start = async () => {
      onStatusChange('loading', 'Đang mở camera và tải nhận diện bàn tay...');

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        onStatusChange(
          'error',
          'Trình duyệt không hỗ trợ truy cập camera. Bạn vẫn có thể thao tác bằng chuột hoặc cảm ứng.',
        );
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
      } catch {
        if (!cancelled) {
          onStatusChange(
            'error',
            'Không thể truy cập camera (bị từ chối hoặc chưa kết nối webcam). Chế độ 3D chuột/cảm ứng vẫn sẵn sàng.',
          );
        }
        return;
      }

      if (cancelled) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      const video = videoRef.current;
      if (!video) return;
      video.srcObject = stream;
      try {
        await video.play();
      } catch {
        // autoplay may still resolve once metadata loads
      }

      // Initialize MediaPipe HandLandmarker lazily so initial page load stays instant
      try {
        const vision = await import('@mediapipe/tasks-vision');
        const fileset = await vision.FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm',
        );
        handLandmarker = await vision.HandLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numHands: 1,
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.55,
          minTrackingConfidence: 0.5,
        });
      } catch {
        if (!cancelled) {
          onStatusChange(
            'active',
            'Camera AR đang bật (không tải được mô hình tay trực tuyến; bạn vẫn kéo thả lọ trực tiếp trên hình ảnh camera).',
          );
        }
      }

      if (cancelled) {
        handLandmarker?.close?.();
        return;
      }

      if (handLandmarker) {
        onStatusChange('active', 'Đã kết nối camera và nhận diện thao tác tay AR.');
      }

      let lastVideoTime = -1;
      const detectLoop = () => {
        if (cancelled) return;
        const vid = videoRef.current;
        const canvas = overlayRef.current;
        if (vid && canvas && vid.readyState >= 2) {
          const cw = (canvas.width = canvas.clientWidth || window.innerWidth);
          const ch = (canvas.height = canvas.clientHeight || window.innerHeight);
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.clearRect(0, 0, cw, ch);
            if (handLandmarker && vid.currentTime !== lastVideoTime) {
              lastVideoTime = vid.currentTime;
              const result = handLandmarker.detectForVideo(vid, performance.now());
              const lm = result.landmarks?.[0];
              if (lm && lm.length >= 21) {
                const vw = vid.videoWidth || cw;
                const vh = vid.videoHeight || ch;
                const rawState = interpretHandLandmarks(lm, wasPinchingRef.current, true);
                wasPinchingRef.current = rawState.isPinching;

                // Map raw normalized video coordinates to match object-cover cropping on mobile portrait
                const rawCursorNormX = rawState.isPinching
                  ? (lm[4].x + lm[8].x) * 0.5
                  : lm[8].x;
                const rawCursorNormY = rawState.isPinching
                  ? (lm[4].y + lm[8].y) * 0.5
                  : lm[8].y;
                const mappedCursor = mapVideoPointToCover(rawCursorNormX, rawCursorNormY, vw, vh, cw, ch, true);

                smoothCursorRef.current.x = smoothValue(smoothCursorRef.current.x, mappedCursor.x, 0.35);
                smoothCursorRef.current.y = smoothValue(smoothCursorRef.current.y, mappedCursor.y, 0.35);
                smoothCursorRef.current.tilt = smoothValue(smoothCursorRef.current.tilt, rawState.tiltAngleRad, 0.3);

                const smoothed: HandGestureState = {
                  ...rawState,
                  cursorX: smoothCursorRef.current.x,
                  cursorY: smoothCursorRef.current.y,
                  tiltAngleRad: smoothCursorRef.current.tilt,
                };
                handInputRef.current.active = true;
                handInputRef.current.state = smoothed;

                if (smoothed.gesture !== lastGestureRef.current) {
                  lastGestureRef.current = smoothed.gesture;
                  onGestureChange(smoothed);
                }

                // Draw crisp mirrored hand skeleton overlay aligned to object-cover video
                const strokeColor =
                  smoothed.gesture === 'peace'
                    ? '#f97316'
                    : smoothed.gesture === 'fist'
                      ? '#f59e0b'
                      : smoothed.isPinching
                        ? '#10b981'
                        : '#38bdf8';

                const pts = lm.map((p) => {
                  const m = mapVideoPointToCover(p.x, p.y, vw, vh, cw, ch, true);
                  return { x: m.x * cw, y: m.y * ch };
                });

                ctx.strokeStyle = strokeColor;
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                for (const [a, b] of HAND_CONNECTIONS) {
                  ctx.moveTo(pts[a].x, pts[a].y);
                  ctx.lineTo(pts[b].x, pts[b].y);
                }
                ctx.stroke();

                for (let i = 0; i < pts.length; i++) {
                  const isKeyTip = i === 4 || i === 8;
                  ctx.fillStyle = isKeyTip ? '#ffffff' : strokeColor;
                  ctx.beginPath();
                  ctx.arc(pts[i].x, pts[i].y, isKeyTip ? 5 : 2.8, 0, Math.PI * 2);
                  ctx.fill();
                }

                // Pinch indicator ring at active cursor
                const cx = smoothed.cursorX * cw;
                const cy = smoothed.cursorY * ch;
                ctx.strokeStyle = strokeColor;
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(cx, cy, smoothed.isPinching ? 16 : 22, 0, Math.PI * 2);
                ctx.stroke();
              } else {
                handInputRef.current.active = false;
                if (lastGestureRef.current !== 'idle') {
                  lastGestureRef.current = 'idle';
                  onGestureChange(null);
                }
              }
            }
          }
        }
        rafId = requestAnimationFrame(detectLoop);
      };

      rafId = requestAnimationFrame(detectLoop);
    };

    start();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      handInputRef.current.active = false;
      handLandmarker?.close?.();
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        className="w-full h-full object-cover"
        style={{ transform: 'scaleX(-1)', opacity: 0.92 }}
      />
      {/* Subtle scrim so 3D glass bottles and HUD labels keep crisp contrast over live rooms */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at center, rgba(13,20,32,0.08) 0%, rgba(13,20,32,0.45) 100%)',
        }}
      />
      <canvas ref={overlayRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
}
