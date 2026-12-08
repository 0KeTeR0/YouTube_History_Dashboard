/** A number that counts up to its value when it appears or changes (none when the system reduces motion). */
import { useEffect, useState } from 'preact/hooks';
import { reducedMotion } from '../charts/Chart.tsx';

export function CountUp(props: { value: number; format: (value: number) => string; durationMs?: number }) {
  const animate = typeof requestAnimationFrame === 'function' && !reducedMotion();
  const [shown, setShown] = useState(animate ? 0 : props.value);
  useEffect(() => {
    if (!animate) {
      setShown(props.value);
      return;
    }
    const start = performance.now();
    const duration = props.durationMs ?? 700;
    let frame = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      setShown(props.value * (1 - (1 - t) ** 3));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [props.value]);
  return <span class="num">{props.format(shown)}</span>;
}
