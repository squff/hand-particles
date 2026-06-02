'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import Scene from '@/components/Scene';
import HandTracker from '@/components/HandTracker';
import { SingleHandData } from '@/lib/gesture';

const EMPTY: SingleHandData = { hand: null, palmX: 0.5, palmY: 0.5, velocityX: 0, velocityY: 0 };

export default function Home() {
  const [data, setData] = useState<SingleHandData>(EMPTY);
  const [status, setStatus] = useState('初始化中...');
  const videoRef = useRef<HTMLVideoElement>(null);

  const onHand = useCallback((d: SingleHandData) => {
    setData(d);
    if (d.hand) {
      const g = d.hand.gesture as number;
      const names: Record<number, string> = {
        0: '✊ 握拳 → 爱心汇集',
        1: '🖐 张手 → 发散',
        2: '✌️ 剪刀手 → 旋转',
        3: '☝️ 食指 → 漩涡',
      };
      setStatus(names[g] ?? '识别中...');
    } else {
      setStatus('未检测到手');
    }
  }, []);

  const onStatus = useCallback((msg: string) => {
    setStatus(msg);
  }, []);

  useEffect(() => {
    navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240 } })
      .then(stream => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
        }
      })
      .catch(e => setStatus('摄像头错误: ' + e.message));
  }, []);

  return (
    <div style={{ width: '100vw', height: '100vh', background: '#000', position: 'relative' }}>
      <Scene singleHand={data} />
      <HandTracker onHand={onHand} onStatus={onStatus} />

      <video
        ref={videoRef}
        autoPlay playsInline muted
        style={{
          position: 'fixed', bottom: 16, right: 16,
          width: 200, borderRadius: 8,
          border: '1px solid rgba(255,255,255,0.2)',
          transform: 'scaleX(-1)', opacity: 0.7, zIndex: 10,
        }}
      />

      <div style={{
        position: 'fixed', top: 16, left: 16,
        color: 'rgba(255,255,255,0.5)',
        fontFamily: 'monospace', fontSize: 13,
        background: 'rgba(0,0,0,0.5)',
        padding: '8px 12px', borderRadius: 6, zIndex: 10,
      }}>
        {status}
      </div>

      <div style={{
        position: 'fixed', bottom: 16, left: 16,
        color: 'rgba(255,255,255,0.3)',
        fontFamily: 'monospace', fontSize: 12, zIndex: 10,
      }}>
        ✊握拳:爱心汇集 | 🖐张手:发散 | ✌️剪刀:旋转 | ☝️食指:漩涡 | 滚轮:缩放
      </div>
    </div>
  );
}
