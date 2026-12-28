import { useEffect, useRef, useState } from 'react';

export default function BlurText({
  text = '',
  delay = 55,
  className = '',
  style = {}
}) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);
  const words = text.split(' ');

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <span ref={ref} className={className} style={{ display: 'inline', ...style }}>
      {words.map((word, idx) => (
        <span
          key={`${word}-${idx}`}
          className={`rb-blur-word ${inView ? 'is-visible' : ''}`}
          style={{
            animationDelay: `${idx * delay}ms`
          }}
        >
          {word}
          {idx < words.length - 1 ? '\u00A0' : ''}
        </span>
      ))}
    </span>
  );
}
