import { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, QrCode, X } from 'lucide-react';
import type { RoomStatus } from '../../shared/types';
import { buildRoomLink, isLocalHost } from '../net/roomLink';
import { copyText } from '../net/copyText';

const QR_SIZE = 272; // incluye el margen de 4 módulos
const SM_QUERY = '(min-width: 640px)';
const LOCALHOST_WARNING =
  'Este QR no funciona en otros equipos porque el juego está abierto en localhost. Abre el juego con la IP de la red, por ejemplo http://192.168.1.20:3000.';

type CopyState = 'idle' | 'copied' | 'failed';

interface RoomShareProps {
  roomCode: string;
  status: RoomStatus;
}

function QrCard({ link, roomCode }: { link: string; roomCode: string }) {
  return (
    <div className="bg-white rounded-lg p-0 inline-flex flex-col items-center">
      <QRCodeSVG
        value={link}
        size={QR_SIZE}
        level="M"
        marginSize={4}
        bgColor="#FFFFFF"
        fgColor="#000000"
        role="img"
        aria-label={`Código QR para entrar a la sala ${roomCode}`}
      />
      <div
        data-testid="room-share-code"
        className="font-mono-tech text-lg font-bold tracking-[0.22em] text-black pb-3"
      >
        {roomCode}
      </div>
    </div>
  );
}

export function RoomShare({ roomCode, status }: RoomShareProps) {
  const [copyState, setCopyState] = useState<CopyState>('idle');
  const [dialogOpen, setDialogOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<number | undefined>(undefined);

  const link = buildRoomLink(window.location.origin, roomCode);
  const local = isLocalHost(window.location.hostname);

  // Cierra el diálogo cuando la ventana pasa a sm o más.
  useEffect(() => {
    const mql = window.matchMedia(SM_QUERY);
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) setDialogOpen(false);
    };
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  // Selecciona el enlace cuando falla la copia.
  useEffect(() => {
    if (copyState === 'failed') {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [copyState]);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  if (status !== 'waiting') return null;

  const handleCopy = async () => {
    window.clearTimeout(timerRef.current);
    const ok = await copyText(link);
    setCopyState(ok ? 'copied' : 'failed');
    if (ok) {
      timerRef.current = window.setTimeout(() => setCopyState('idle'), 1800);
    }
  };

  return (
    <section
      data-testid="room-share"
      className="rounded-lg bg-[#080D19] border border-slate-800 p-4 space-y-3"
    >
      <h2 className="font-display text-base font-bold text-white">Invita con QR</h2>

      {local && (
        <p role="alert" className="text-xs text-[#FF9900]">
          {LOCALHOST_WARNING}
        </p>
      )}

      <div className="hidden sm:flex justify-center">
        <QrCard link={link} roomCode={roomCode} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setDialogOpen(true)}
          className="sm:hidden px-3 py-1.5 rounded bg-[#13203B] hover:bg-slate-700 text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer"
        >
          <QrCode className="w-3.5 h-3.5" />
          <span>Mostrar QR</span>
        </button>
        <button
          type="button"
          onClick={handleCopy}
          className="px-3 py-1.5 rounded bg-[#13203B] hover:bg-slate-700 text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer"
        >
          {copyState === 'copied' ? (
            <Check className="w-3.5 h-3.5 text-[#22C55E]" />
          ) : (
            <Copy className="w-3.5 h-3.5" />
          )}
          <span>Copiar enlace</span>
        </button>
      </div>

      <div aria-live="polite">
        {copyState === 'copied' && <p className="text-xs text-[#22C55E]">Enlace copiado</p>}
        {copyState === 'failed' && (
          <div className="space-y-2">
            <p className="text-xs text-[#EF4444]">No se pudo copiar. Copia el enlace a mano.</p>
            <input
              ref={inputRef}
              readOnly
              value={link}
              aria-label="Enlace de la sala"
              onFocus={(e) => e.currentTarget.select()}
              className="w-full px-2 py-1.5 rounded bg-[#0E172A] border border-slate-700 text-xs font-mono-tech text-white"
            />
          </div>
        )}
      </div>

      {dialogOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 sm:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Código QR de la sala"
        >
          <div className="rounded-xl bg-[#0C1426] border border-slate-700 p-4 space-y-3 max-w-full">
            <div className="flex justify-center">
              <QrCard link={link} roomCode={roomCode} />
            </div>
            <button
              type="button"
              onClick={() => setDialogOpen(false)}
              className="w-full px-3 py-2 rounded bg-[#13203B] hover:bg-slate-700 text-sm font-medium text-white flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>Cerrar</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
