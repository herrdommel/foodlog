const WANTED = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];

interface DetectedBarcode {
  rawValue: string;
}

export interface NativeDetector {
  detect(source: ImageBitmapSource): Promise<DetectedBarcode[]>;
}

interface NativeDetectorConstructor {
  new (options: { formats: string[] }): NativeDetector;
  getSupportedFormats(): Promise<string[]>;
}

// Chrome on Android (and some desktop builds) ship a barcode reader that is far better than any
// JavaScript one on phone cameras. Everything else falls back to zxing.
export async function createNativeDetector(): Promise<NativeDetector | null> {
  const Detector = (window as unknown as { BarcodeDetector?: NativeDetectorConstructor })
    .BarcodeDetector;
  if (!Detector) return null;
  try {
    const supported = await Detector.getSupportedFormats();
    const formats = WANTED.filter((format) => supported.includes(format));
    return formats.length > 0 ? new Detector({ formats }) : null;
  } catch {
    return null;
  }
}

export async function firstBarcode(
  detector: NativeDetector,
  source: ImageBitmapSource,
): Promise<string | null> {
  const found = await detector.detect(source);
  return found[0]?.rawValue ?? null;
}
