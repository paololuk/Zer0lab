import React from 'react';

interface RangeInputProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  className?: string;
  title?: string;
}

/**
 * Slider con rotella: sopra il cursore la rotella cambia il valore invece di
 * scorrere la sidebar (Shift per passi fini). Serve un listener nativo perché
 * React registra `wheel` come passivo e preventDefault verrebbe ignorato.
 *
 * La rotella ascolta un contenitore con padding e margine negativo: l'area
 * sensibile è più alta della pista (4 px), senza spostare il layout.
 */
export const RangeInput: React.FC<RangeInputProps> = ({
  value,
  min,
  max,
  step = 1,
  onChange,
  className = '',
  title,
}) => {
  const wrapRef = React.useRef<HTMLDivElement | null>(null);
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const onChangeRef = React.useRef(onChange);
  onChangeRef.current = onChange;

  React.useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      const input = inputRef.current;
      if (!input) return;
      e.preventDefault();
      e.stopPropagation();
      const dir = e.deltaY < 0 ? 1 : -1;
      const factor = e.shiftKey ? 0.1 : 1;
      const current = Number(input.value);
      const next = Math.min(max, Math.max(min, Number((current + dir * step * factor).toFixed(4))));
      if (next !== current) onChangeRef.current(next);
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [min, max, step]);

  return (
    <div ref={wrapRef} className="py-2 -my-2 flex items-center">
      <input
        ref={inputRef}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChangeRef.current(parseFloat(e.target.value))}
        className={`w-full ${className}`}
        title={title}
      />
    </div>
  );
};
