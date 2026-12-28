import { useEffect, useRef } from 'react';

export default function Waves({
  lineColor = 'rgba(0, 102, 255, 0.14)',
  secondaryLineColor = 'rgba(56, 189, 248, 0.14)',
  waveSpeed = 0.016,
  amplitude = 22,
  lineCount = 7,
  className = '',
  style = {}
}) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    let width = 0;
    let height = 0;
    let animId = null;
    let isVisible = true;
    let phase = 0;
    const pointer = { x: -9999, y: -9999, active: false };

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = parent.clientWidth;
      height = parent.clientHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawFrame = () => {
      if (!width || !height) return;
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < lineCount; i++) {
        const progress = i / Math.max(1, lineCount - 1);
        const baseY = height * (0.28 + progress * 0.52);
        const freq = 0.0042 + i * 0.00055;
        const localAmp = amplitude * (0.75 + Math.sin(i * 1.1) * 0.35);
        const speedOffset = phase * (1 + i * 0.14);

        ctx.beginPath();
        ctx.strokeStyle = i % 2 === 0 ? lineColor : secondaryLineColor;
        ctx.lineWidth = i % 2 === 0 ? 1.5 : 1.15;

        const step = 12;
        for (let x = 0; x <= width + step; x += step) {
          let y =
            baseY +
            Math.sin(x * freq + speedOffset) * localAmp +
            Math.cos(x * freq * 0.55 - speedOffset * 0.7) * (localAmp * 0.45);

          if (pointer.active) {
            const dx = x - pointer.x;
            const dy = baseY - pointer.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 180) {
              const pull = (1 - dist / 180) * 20;
              y += Math.sin(dist * 0.045 - phase * 2.5) * pull;
            }
          }

          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    };

    const tick = () => {
      if (!isVisible) {
        animId = null;
        return;
      }
      phase += waveSpeed;
      drawFrame();
      animId = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (prefersReducedMotion) {
        drawFrame();
        return;
      }
      if (!animId && isVisible) {
        animId = requestAnimationFrame(tick);
      }
    };

    const handleMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = true;
    };

    const handleLeave = () => {
      pointer.active = false;
    };

    const ro = new ResizeObserver(() => {
      resize();
      if (prefersReducedMotion) drawFrame();
    });
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const io = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting;
        if (isVisible) startLoop();
      },
      { threshold: 0.01 }
    );
    io.observe(canvas);

    resize();
    startLoop();
    window.addEventListener('pointermove', handleMove, { passive: true });
    window.addEventListener('pointerleave', handleLeave, { passive: true });

    return () => {
      if (animId) cancelAnimationFrame(animId);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerleave', handleLeave);
    };
  }, [lineColor, secondaryLineColor, waveSpeed, amplitude, lineCount]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={className}
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 0,
        ...style
      }}
    />
  );
}
