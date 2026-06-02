'use client';

import { useEffect, useRef } from 'react';
import { HandLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import { SingleHandData, HandData, analyzeHand } from '@/lib/gesture';

interface Props {
  onHand: (data: SingleHandData) => void;
  onStatus: (msg: string) => void;
}

let globalStream: MediaStream | null = null;

export default function HandTracker({ onHand, onStatus }: Props) {
  const landmarkerRef = useRef<HandLandmarker | null>(null);
  const rafRef = useRef<number>(0);
  const prevRef = useRef<{ x: number; y: number; time: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    let video: HTMLVideoElement | null = null;

    async function init() {
      try {
        onStatus('加载视觉库...');
        const vision = await FilesetResolver.forVisionTasks('/wasm');
        if (cancelled) return;

        onStatus('加载手部模型...');
        const landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: '/models/hand_landmarker.task',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numHands: 1,
          minHandDetectionConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });

        if (cancelled) return;
        landmarkerRef.current = landmarker;

        onStatus('打开摄像头...');
        if (globalStream) {
          globalStream.getTracks().forEach(t => t.stop());
          globalStream = null;
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 320, height: 240, facingMode: 'user' },
        });

        if (cancelled) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }

        globalStream = stream;
        video = document.createElement('video');
        video.srcObject = stream;
        video.autoplay = true;
        video.playsInline = true;
        await video.play();
        if (cancelled) return;

        onStatus('就绪');

        let frameCount = 0;
        function detect() {
          if (cancelled || !landmarkerRef.current || !video) return;
          frameCount++;

          if (video.readyState >= 2 && frameCount % 3 === 0) {
            try {
              const results = landmarkerRef.current.detectForVideo(video, performance.now());
              const now = performance.now();

              let hand: HandData | null = null;
              if (results.landmarks && results.landmarks.length > 0) {
                hand = analyzeHand(results.landmarks[0]);
              }

              let vx = 0, vy = 0;
              if (hand && prevRef.current) {
                const dt = (now - prevRef.current.time) / 1000;
                if (dt > 0 && dt < 0.3) {
                  vx = (hand.palm.x - prevRef.current.x) / dt;
                  vy = (hand.palm.y - prevRef.current.y) / dt;
                }
              }
              if (hand) prevRef.current = { x: hand.palm.x, y: hand.palm.y, time: now };

              onHand({
                hand,
                palmX: hand ? hand.palm.x : 0.5,
                palmY: hand ? hand.palm.y : 0.5,
                velocityX: vx,
                velocityY: vy,
              });
            } catch (e) {}
          }
          rafRef.current = requestAnimationFrame(detect);
        }
        detect();

      } catch (e: any) {
        onStatus('错误: ' + (e.message || e));
      }
    }

    init();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafRef.current);
      if (video?.srcObject) {
        (video.srcObject as MediaStream).getTracks().forEach(t => t.stop());
        globalStream = null;
      }
    };
  }, [onHand, onStatus]);

  return null;
}
