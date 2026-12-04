"use client";

import { useEffect, useState } from "react";

const chevron = Array.from({ length: 9 }, (_, i) =>
  (i % 3 + Math.abs(Math.floor(i / 3) - 1)) * 90
);
const orbitOrder = [0, 1, 2, 5, 8, 7, 6, 3];
const orbit = Array.from({ length: 9 }, (_, i) => {
  const position = orbitOrder.indexOf(i);
  return position === -1 ? null : position * 110;
});
const patterns = {
  Drive: { delays: chevron, duration: 650, round: false },
  Dots: { delays: chevron, duration: 650, round: true },
  Orbit: { delays: orbit, duration: 950, round: false },
};

function useElapsed() {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const timer = window.setInterval(() => setElapsed(Math.floor((performance.now() - start) / 100)), 100);
    return () => window.clearInterval(timer);
  }, []);
  const seconds = elapsed / 10;
  return seconds < 60 ? `${seconds.toFixed(1)}s` : `${Math.floor(seconds / 60)}m ${(seconds % 60).toFixed(1)}s`;
}

export default function LoadingState({ label = "Churning", variant = "Drive" }: {
  label?: string;
  variant?: keyof typeof patterns;
}) {
  const elapsed = useElapsed();
  const { delays, duration, round } = patterns[variant] ?? patterns.Drive;

  return (
    <div className="loading-state flex w-fit items-center gap-2.5">
      <span aria-hidden="true" className="grid grid-cols-[repeat(3,4px)] gap-[1.5px]">
        {delays.map((delay, index) => (
          <span
            key={index}
            className={`loading-state-pixel size-[4px] ${round ? "rounded-full" : "rounded-[1px]"}`}
            style={{ opacity: delay === null ? 0.07 : 0.15, animationDuration: `${duration}ms`, animationDelay: delay === null ? undefined : `${delay}ms` }}
            data-pulse={delay !== null || undefined}
          />
        ))}
      </span>
      <span role="status" className="loading-state-label text-[13px] font-medium">{label}</span>
      <span aria-hidden="true" className="font-mono text-[12px] tabular-nums">{elapsed}</span>
    </div>
  );
}
