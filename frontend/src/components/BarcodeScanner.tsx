import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { IconBolt, IconBoltOff } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import type { BrowserMultiFormatReader } from '@zxing/browser';
import { isValidBarcode } from '@foodlog/shared';
import { createNativeDetector, firstBarcode, type NativeDetector } from '../lib/barcodeDetector.ts';
import {
  cameraFeatures,
  focusOn,
  openRearCamera,
  setTorch,
  stopStream,
  type CameraFeatures,
} from '../lib/camera.ts';
import { hasTouchCamera } from '../lib/device.ts';
import { Button, FilePicker, Notice } from './ui.tsx';

type Controls = { stop: () => void };

const SLOW_AFTER_MS = 15_000;
const NO_FEATURES: CameraFeatures = { torch: false, tapFocus: false };

// The scanner is large and only needed when someone actually scans, so it loads on demand.
async function createReader(): Promise<BrowserMultiFormatReader> {
  const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([
    import('@zxing/browser'),
    import('@zxing/library'),
  ]);
  const hints = new Map();
  hints.set(DecodeHintType.POSSIBLE_FORMATS, [
    BarcodeFormat.EAN_13,
    BarcodeFormat.EAN_8,
    BarcodeFormat.UPC_A,
    BarcodeFormat.UPC_E,
  ]);
  hints.set(DecodeHintType.TRY_HARDER, true);
  return new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 150 });
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

// Phone photos have far more pixels than a reader needs, and the bars blur into the noise at full
// size, so the photo is tried at several smaller sizes as well.
async function decodeWithZxing(bitmap: ImageBitmap): Promise<string | null> {
  const reader = await createReader();
  const widths = [2400, 1600, 1000, 640].filter((width) => width <= bitmap.width);
  for (const width of widths.length > 0 ? widths : [bitmap.width]) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = Math.max(1, Math.round((bitmap.height * width) / bitmap.width));
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    try {
      const text = reader.decodeFromCanvas(canvas).getText();
      if (isValidBarcode(text)) return text;
    } catch {
      continue;
    }
  }
  return null;
}

async function decodePhoto(file: File): Promise<string | null> {
  if (typeof createImageBitmap !== 'function') {
    const reader = await createReader();
    const text = (await reader.decodeFromImageUrl(await readAsDataUrl(file))).getText();
    return isValidBarcode(text) ? text : null;
  }
  const bitmap = await createImageBitmap(file);
  try {
    const native = await createNativeDetector();
    if (native) {
      const code = await firstBarcode(native, bitmap).catch(() => null);
      if (code && isValidBarcode(code)) return code;
    }
    return await decodeWithZxing(bitmap);
  } finally {
    bitmap.close();
  }
}

export function canUseCamera(): boolean {
  return typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);
}

// `attempt` changes whenever the person types a number or looks one up, which makes an old
// scan error disappear.
export function BarcodeScanner({
  onDetected,
  attempt = 0,
}: {
  onDetected: (code: string) => void;
  attempt?: number;
}) {
  const { t } = useTranslation();
  const video = useRef<HTMLVideoElement>(null);
  const controls = useRef<Controls | null>(null);
  const track = useRef<MediaStreamTrack | null>(null);
  const [scanning, setScanning] = useState(false);
  const [slow, setSlow] = useState(false);
  const [features, setFeatures] = useState(NO_FEATURES);
  const [torchOn, setTorchOn] = useState(false);
  const [focusRing, setFocusRing] = useState<{ x: number; y: number } | null>(null);
  const [failure, setFailure] = useState<{ text: string; attempt: number } | null>(null);
  const message = failure?.attempt === attempt ? failure.text : null;
  const setMessage = (text: string | null) => setFailure(text ? { text, attempt } : null);
  const live = canUseCamera();

  const stop = () => {
    controls.current?.stop();
    controls.current = null;
    track.current = null;
    setFeatures(NO_FEATURES);
    setTorchOn(false);
    setScanning(false);
  };

  useEffect(
    () => () => {
      controls.current?.stop();
    },
    [],
  );

  useEffect(() => {
    if (!scanning) return;
    const timer = window.setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => {
      window.clearTimeout(timer);
      setSlow(false);
    };
  }, [scanning]);

  const found = (code: string) => {
    navigator.vibrate?.(60);
    stop();
    onDetected(code);
  };

  const startNative = async (detector: NativeDetector, stream: MediaStream): Promise<Controls> => {
    const element = video.current;
    if (!element) throw new Error('no video element');
    element.srcObject = stream;
    await element.play();
    let busy = false;
    const timer = window.setInterval(() => {
      if (busy) return;
      busy = true;
      firstBarcode(detector, element)
        .then((code) => {
          if (code && isValidBarcode(code)) found(code);
        })
        .catch(() => undefined)
        .finally(() => {
          busy = false;
        });
    }, 200);
    return {
      stop: () => {
        window.clearInterval(timer);
        element.srcObject = null;
      },
    };
  };

  const startZxing = async (stream: MediaStream): Promise<Controls> => {
    const reader = await createReader();
    return reader.decodeFromStream(stream, video.current ?? undefined, (result) => {
      const code = result?.getText();
      if (code && isValidBarcode(code)) found(code);
    });
  };

  const startCamera = async () => {
    setMessage(null);
    setScanning(true);
    let stream: MediaStream | null = null;
    try {
      stream = await openRearCamera();
      const opened = stream;
      track.current = opened.getVideoTracks()[0] ?? null;
      setFeatures(cameraFeatures(track.current ?? undefined));
      const native = await createNativeDetector();
      const scan = native ? await startNative(native, opened) : await startZxing(opened);
      controls.current = {
        stop: () => {
          scan.stop();
          stopStream(opened);
        },
      };
    } catch {
      if (stream) stopStream(stream);
      setScanning(false);
      setMessage(t('barcode.cameraFailed'));
    }
  };

  const toggleTorch = async () => {
    if (!track.current) return;
    if (await setTorch(track.current, !torchOn)) setTorchOn(!torchOn);
  };

  const focusAt = (event: MouseEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!track.current || !features.tapFocus || rect.width === 0 || rect.height === 0) return;
    const x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    setFocusRing({ x, y });
    window.setTimeout(() => setFocusRing(null), 700);
    void focusOn(track.current, x, y);
  };

  const readPhoto = async (file: File | undefined) => {
    if (!file) return;
    setMessage(null);
    try {
      const code = await decodePhoto(file);
      if (!code) throw new Error('not a barcode');
      onDetected(code);
    } catch {
      setMessage(t('barcode.notFoundInPhoto'));
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {live && !scanning && (
          <Button
            type="button"
            variant="secondary"
            className="w-full sm:w-auto"
            onClick={startCamera}
          >
            {t('media.camera')}
          </Button>
        )}
        {scanning && (
          <Button type="button" variant="secondary" className="w-full sm:w-auto" onClick={stop}>
            {t('barcode.stopCamera')}
          </Button>
        )}
        {scanning && features.torch && (
          <Button
            type="button"
            variant="secondary"
            aria-pressed={torchOn}
            className="inline-flex w-full items-center justify-center gap-2 sm:w-auto"
            onClick={() => void toggleTorch()}
          >
            {torchOn ? (
              <IconBoltOff size={18} aria-hidden="true" />
            ) : (
              <IconBolt size={18} aria-hidden="true" />
            )}
            {t('barcode.torch')}
          </Button>
        )}
        {!live && hasTouchCamera() && (
          <FilePicker label={t('media.camera')} capture onFile={(file) => void readPhoto(file)} />
        )}
        <FilePicker label={t('media.library')} onFile={(file) => void readPhoto(file)} />
      </div>
      {scanning && (
        <div role="presentation" className="relative" onClick={focusAt}>
          <video
            ref={video}
            muted
            playsInline
            aria-label={t('barcode.cameraView')}
            className="aspect-video w-full rounded-lg bg-dark object-cover"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-[10%] inset-y-[28%] rounded-lg border-2 border-cream/80"
          />
          {focusRing && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute size-12 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-cream"
              style={{ left: `${focusRing.x * 100}%`, top: `${focusRing.y * 100}%` }}
            />
          )}
        </div>
      )}
      {scanning && <p className="text-xs text-fg/75">{t('barcode.scanHint')}</p>}
      {scanning && slow && <Notice>{t('barcode.slowHint')}</Notice>}
      {!live && <p className="text-xs text-fg/75">{t('barcode.noCamera')}</p>}
      {message && (
        <p role="alert" className="rounded-lg bg-coral/15 px-3 py-2 text-sm">
          {message}
        </p>
      )}
    </div>
  );
}
