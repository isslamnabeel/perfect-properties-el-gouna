import { useEffect, useRef, useState, type PointerEvent } from 'react';

/** Touch/mouse signature pad. Empty until the guest draws; Clear resets the canvas. */
export function SignaturePad({ onChange, clearLabel = 'مسح التوقيع' }: { onChange: (dataUrl: string | null) => void; clearLabel?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const dirty = useRef(false);
  const [empty, setEmpty] = useState(true);

  const resize = () => {
    const canvas = ref.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const prev = dirty.current ? canvas.toDataURL('image/png') : null;
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0E4A57';
    ctx.lineWidth = 2.1;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, rect.width, rect.height);
    if (prev) {
      const img = new Image();
      img.onload = () => ctx.drawImage(img, 0, 0, rect.width, rect.height);
      img.src = prev;
    }
  };

  useEffect(() => {
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  const pos = (e: PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const start = (e: PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    const ctx = e.currentTarget.getContext('2d');
    const p = pos(e);
    ctx?.beginPath();
    ctx?.moveTo(p.x, p.y);
  };
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    e.preventDefault();
    const ctx = e.currentTarget.getContext('2d');
    const p = pos(e);
    ctx?.lineTo(p.x, p.y);
    ctx?.stroke();
    dirty.current = true;
    setEmpty(false);
  };
  const end = () => {
    if (!drawing.current) return;
    drawing.current = false;
    const canvas = ref.current;
    if (canvas && dirty.current) onChange(canvas.toDataURL('image/png'));
  };

  const clear = () => {
    dirty.current = false;
    setEmpty(true);
    onChange(null);
    resize();
  };

  return (
    <div className="sigpad">
      <canvas
        ref={ref}
        className="sigcanvas"
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        aria-label="لوحة التوقيع"
      />
      <div className="sigbar">
        <span className="fine">{empty ? 'وقّع بإصبعك أو بالماوس داخل الإطار' : 'تم التقاط التوقيع'}</span>
        <button type="button" className="btn2" onClick={clear}>{clearLabel}</button>
      </div>
    </div>
  );
}
