import { useEffect, useRef, useState } from 'react';

export default function AnimatedContent({
  children,
  delay = 0,
  distance = 22,
  duration = 0.55,
  className = '',
  style = {}
}) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`rb-animated-content ${visible ? 'is-visible' : ''} ${className}`}
      style={{
        '--rb-distance': `${distance}px`,
        '--rb-duration': `${duration}s`,
        '--rb-delay': `${delay}ms`,
        ...style
      }}
    >
      {children}
    </div>
  );
}
