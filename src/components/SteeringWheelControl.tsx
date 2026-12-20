import { useRef, useState } from 'react';

interface SteeringWheelControlProps {
  onSteerAxis: (axis: number) => void;
  disabled?: boolean;
}

const MAX_ANGLE_DEG = 150;

function normalizeDeltaDeg(delta: number): number {
  let d = delta;
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  return d;
}

export function SteeringWheelControl({ onSteerAxis, disabled = false }: SteeringWheelControlProps) {
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const lastAngleRef = useRef(0);
  const currentDegRef = useRef(0);

  const [angleDeg, setAngleDeg] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const getPointerAngleDeg = (clientX: number, clientY: number): number => {
    const el = wheelRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI;
  };

  const finishDrag = () => {
    pointerIdRef.current = null;
    currentDegRef.current = 0;
    setIsDragging(false);
    setAngleDeg(0);
    onSteerAxis(0);
  };

  return (
    <div className="flex flex-col items-center gap-1 select-none">
      <div
        ref={wheelRef}
        onPointerDown={(e) => {
          if (disabled) return;
          e.preventDefault();
          e.stopPropagation();
          e.currentTarget.setPointerCapture(e.pointerId);
          pointerIdRef.current = e.pointerId;
          lastAngleRef.current = getPointerAngleDeg(e.clientX, e.clientY);
          setIsDragging(true);
        }}
        onPointerMove={(e) => {
          if (disabled || pointerIdRef.current !== e.pointerId) return;
          e.preventDefault();
          const nextPointerAngle = getPointerAngleDeg(e.clientX, e.clientY);
          const delta = normalizeDeltaDeg(nextPointerAngle - lastAngleRef.current);
          lastAngleRef.current = nextPointerAngle;

          const clamped = Math.max(
            -MAX_ANGLE_DEG,
            Math.min(MAX_ANGLE_DEG, currentDegRef.current + delta)
          );
          currentDegRef.current = clamped;
          setAngleDeg(clamped);

          const rawAxis = clamped / MAX_ANGLE_DEG;
          const dead = 0.04;
          const axis =
            Math.abs(rawAxis) < dead
              ? 0
              : Math.sign(rawAxis) * ((Math.abs(rawAxis) - dead) / (1 - dead));
          onSteerAxis(axis);
        }}
        onPointerUp={(e) => {
          if (pointerIdRef.current === e.pointerId) finishDrag();
        }}
        onPointerCancel={(e) => {
          if (pointerIdRef.current === e.pointerId) finishDrag();
        }}
        onLostPointerCapture={() => {
          if (pointerIdRef.current !== null) finishDrag();
        }}
        className={`relative flex h-[132px] w-[132px] touch-none items-center justify-center rounded-full sm:h-[154px] sm:w-[154px] ${
          disabled ? 'pointer-events-none' : 'cursor-grab active:cursor-grabbing'
        }`}
        aria-label="Steering Wheel"
      >
        {/* Subtle translucent backing ring for clear visibility against bright sky or grass */}
        <div className="pointer-events-none absolute inset-0 rounded-full bg-[#0d1822]/45 ring-2 ring-white/20" />

        {/* Rotating 3-spoke Coach Bus Steering Wheel SVG */}
        <svg
          viewBox="0 0 160 160"
          className="h-full w-full drop-shadow-2xl"
          style={{
            transform: `rotate(${angleDeg}deg)`,
            transition: isDragging ? 'none' : 'transform 170ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          {/* Outer dark leather rim */}
          <circle
            cx="80"
            cy="80"
            r="64"
            fill="none"
            stroke="#161c24"
            strokeWidth="18"
          />
          {/* Subtle top specular rim highlight */}
          <circle
            cx="80"
            cy="80"
            r="64"
            fill="none"
            stroke="#323f4f"
            strokeWidth="4"
            strokeDasharray="110 295"
            strokeDashoffset="55"
            strokeLinecap="round"
          />
          {/* Outer grip stitching edge */}
          <circle
            cx="80"
            cy="80"
            r="73"
            fill="none"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="1.5"
          />

          {/* Metallic brushed coach wheel spokes */}
          <path d="M 22 76 L 62 76 L 62 88 L 22 88 Z" fill="#9fb0c2" stroke="#1d2630" strokeWidth="2" />
          <path d="M 98 76 L 138 76 L 138 88 L 98 88 Z" fill="#9fb0c2" stroke="#1d2630" strokeWidth="2" />
          <path d="M 72 96 L 88 96 L 91 138 L 69 138 Z" fill="#9fb0c2" stroke="#1d2630" strokeWidth="2" />

          {/* Grip thumb contours */}
          <rect x="13" y="64" width="12" height="16" rx="4" fill="#232c37" />
          <rect x="135" y="64" width="12" height="16" rx="4" fill="#232c37" />

          {/* Bright yellow-amber top center marker stripe */}
          <rect x="74" y="6" width="12" height="20" rx="3" fill="#f8cb5e" stroke="#161c24" strokeWidth="2" />

          {/* Heavy coach center horn pad hub */}
          <circle cx="80" cy="80" r="24" fill="#1e2733" stroke="#cbd5e1" strokeWidth="2.5" />
          <circle cx="80" cy="80" r="15" fill="#2563a8" />
          {/* Minimalist bus grille crest icon inside hub */}
          <rect x="72" y="74" width="16" height="10" rx="2" fill="#eef4fa" />
          <rect x="74" y="76" width="12" height="4" rx="1" fill="#2563a8" />
          <circle cx="75.5" cy="85" r="1.6" fill="#f8cb5e" />
          <circle cx="84.5" cy="85" r="1.6" fill="#f8cb5e" />
        </svg>
      </div>
      <span className="rounded bg-[#0d1822]/75 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white/85">
        Steer
      </span>
    </div>
  );
}
