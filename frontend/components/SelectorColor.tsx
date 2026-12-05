'use client';

const SUGERIDOS = ['#246b38', '#0f766e', '#1d4ed8', '#4338ca', '#7c3aed', '#be123c', '#c2410c', '#a16207', '#334155', '#0e7490'];

/** Selector de color principal: muestras sugeridas + selector libre */
export function SelectorColor({ valor, alCambiar }: { valor: string; alCambiar: (c: string) => void }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {SUGERIDOS.map(c => (
          <button
            key={c}
            type="button"
            onClick={() => alCambiar(c)}
            aria-label={`Color ${c}`}
            className={`size-10 rounded-xl ring-offset-2 transition hover:scale-105 ${valor.toLowerCase() === c ? 'ring-2 ring-slate-900' : ''}`}
            style={{ background: c }}
          />
        ))}
      </div>
      <div className="flex items-center gap-3">
        <input type="color" value={valor} onChange={e => alCambiar(e.target.value)} className="h-11 w-16 cursor-pointer rounded-xl border border-slate-200 bg-white p-1" aria-label="Color personalizado" />
        <code className="rounded-lg bg-slate-100 px-3 py-2 text-sm">{valor.toUpperCase()}</code>
        <div className="ml-auto flex overflow-hidden rounded-xl">
          {[90, 70, 0, -30, -55].map(p => (
            <span key={p} className="h-11 w-8" style={{ background: p >= 0 ? `color-mix(in oklab, ${valor} ${100 - p}%, white)` : `color-mix(in oklab, ${valor} ${100 + p}%, black)` }} />
          ))}
        </div>
      </div>
    </div>
  );
}
