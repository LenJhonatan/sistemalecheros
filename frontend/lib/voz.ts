'use client';
import { useCallback, useRef, useState } from 'react';

/* Reconocimiento de voz del navegador (es-PE), usado en búsquedas y en el dictado de litros. */

type Reconocedor = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: (e: { results: { 0: { transcript: string } }[] }) => void;
  onerror: () => void;
  onend: () => void;
  start: () => void;
  stop: () => void;
};

export function useVoz(alReconocer: (texto: string) => void) {
  const [escuchando, setEscuchando] = useState(false);
  const [error, setError] = useState('');
  const ref = useRef<Reconocedor | null>(null);

  const alternar = useCallback(() => {
    if (escuchando) {
      ref.current?.stop();
      return;
    }
    const w = window as unknown as { SpeechRecognition?: new () => Reconocedor; webkitSpeechRecognition?: new () => Reconocedor };
    const Clase = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Clase) {
      setError('Este navegador no permite búsqueda por voz.');
      return;
    }
    const r = new Clase();
    r.lang = 'es-PE';
    r.interimResults = false;
    r.maxAlternatives = 1;
    r.onresult = e => alReconocer(e.results[0][0].transcript.trim());
    r.onerror = () => setError('No se pudo usar el micrófono. Revisa el permiso del navegador.');
    r.onend = () => setEscuchando(false);
    ref.current = r;
    setError('');
    setEscuchando(true);
    r.start();
  }, [escuchando, alReconocer]);

  return { escuchando, error, alternar };
}

/** Convierte frases como "veinte litros y medio" o "35.5" en número */
export function interpretarLitros(texto: string): number | null {
  const t = String(texto || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/,/g, '.').trim();
  const cifra = t.match(/\d+(?:\.\d+)?/);
  if (cifra) {
    let cantidad = Number(cifra[0]);
    if (/\bmedio\b|\bmedia\b/.test(t) && Number.isInteger(cantidad)) cantidad += 0.5;
    return cantidad;
  }
  const palabras = t.replace(/\blitros?\b/g, ' ').replace(/\by\b/g, ' ').split(/\s+/).filter(Boolean);
  const unidades: Record<string, number> = { cero: 0, un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiuno: 21, veintiun: 21, veintiuna: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29 };
  const decenas: Record<string, number> = { treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90 };
  const centenas: Record<string, number> = { cien: 100, ciento: 100, doscientos: 200, doscientas: 200, trescientos: 300, trescientas: 300, cuatrocientos: 400, quinientos: 500, seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900 };
  let grupo = 0, total = 0, encontro = false, medio = false;
  for (const p of palabras) {
    if (p === 'medio' || p === 'media') { medio = true; continue; }
    if (p in unidades) { grupo += unidades[p]; encontro = true; continue; }
    if (p in decenas) { grupo += decenas[p]; encontro = true; continue; }
    if (p in centenas) { grupo += centenas[p]; encontro = true; continue; }
    if (p === 'mil') { total += (grupo || 1) * 1000; grupo = 0; encontro = true; }
  }
  if (!encontro && !medio) return null;
  return total + grupo + (medio ? 0.5 : 0);
}
