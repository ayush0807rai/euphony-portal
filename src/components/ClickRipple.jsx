import { useEffect, useRef } from 'react';

/**
 * Minimalist subtle micro-ripple feedback on pointer down / click:
 * Single hairline ring + faint radial wash that expands softly (~20px) and fades out.
 */
export default function ClickRipple({
  color = 'rgba(186, 230, 253, 0.28)',
  glowColor = 'rgba(56, 189, 248, 0.08)',
  maxRadius = 20,
  duration = 340,
  children
}) {
  const canvasRef = useRef(null);
  const ripplesRef = useRef([]);
  const rafRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (prefersReduced) return undefined;

    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
      canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
    };

    const draw = (now) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafRef.current = null;
        return;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      ripplesRef.current = ripplesRef.current.filter((item) => {
        const elapsed = now - item.start;
        if (elapsed >= duration) return false;

        const t = elapsed / duration;
        // Smooth cubic ease-out for gentle deceleration
        const eased = 1 - Math.pow(1 - t, 3);
        const radius = 3 + eased * maxRadius;
        const alpha = (1 - t) * (1 - t);

        ctx.save();
        ctx.globalAlpha = alpha;

        // Subtle inner wash
        const grad = ctx.createRadialGradient(item.x, item.y, 0, item.x, item.y, radius);
        grad.addColorStop(0, glowColor);
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(item.x, item.y, radius, 0, Math.PI * 2);
        ctx.fill();

        // Crisp 1px hairline ring
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(item.x, item.y, radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.restore();
        return true;
      });

      if (ripplesRef.current.length > 0) {
        rafRef.current = window.requestAnimationFrame(draw);
      } else {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        rafRef.current = null;
      }
    };

    const handlePointerDown = (e) => {
      if (e.button && e.button !== 0) return;
      ripplesRef.current.push({
        x: e.clientX,
        y: e.clientY,
        start: performance.now()
      });
      if (!rafRef.current) {
        rafRef.current = window.requestAnimationFrame(draw);
      }
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });

    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointerdown', handlePointerDown);
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, [color, glowColor, maxRadius, duration]);

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        style={{
          position: 'fixed',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          zIndex: 9998
        }}
      />
      {children}
    </>
  );
}
