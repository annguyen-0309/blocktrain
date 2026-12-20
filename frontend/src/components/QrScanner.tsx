import { useEffect, useRef } from 'react';
import { Html5Qrcode } from 'html5-qrcode';

export default function QrScanner({ onScan, onClose }: { onScan: (value: string) => void; onClose: () => void }) {
  const scanner = useRef<Html5Qrcode | null>(null);
  useEffect(() => { const instance = new Html5Qrcode('qr-reader'); scanner.current = instance; instance.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 230, height: 230 } }, (decoded) => { onScan(decoded); instance.stop().catch(() => undefined); }, () => undefined).catch(() => undefined); return () => { instance.stop().catch(() => undefined); }; }, [onScan]);
  return <div className="space-y-3"><div id="qr-reader" className="overflow-hidden rounded-xl border bg-black" /><button onClick={onClose} className="w-full rounded-lg border px-4 py-2 text-sm">Đóng camera</button></div>;
}
