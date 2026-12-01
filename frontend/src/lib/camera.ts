// Without a size request phones often deliver 640x480, too coarse for thin bars.
const VIDEO: MediaTrackConstraints = {
  facingMode: 'environment',
  width: { ideal: 1920 },
  height: { ideal: 1080 },
};

// A barcode at a normal reading distance is small in the frame, a little zoom fills it.
const ZOOM = 1.5;

// These camera features are not in the TypeScript DOM typings yet.
type ExtendedCapabilities = MediaTrackCapabilities & {
  focusMode?: string[];
  zoom?: { min: number; max: number; step: number };
  torch?: boolean;
};
type ExtendedConstraintSet = MediaTrackConstraintSet & {
  focusMode?: string;
  zoom?: number;
  torch?: boolean;
  pointsOfInterest?: { x: number; y: number }[];
};

function capabilitiesOf(track: MediaStreamTrack | undefined): ExtendedCapabilities {
  return (track?.getCapabilities?.() ?? {}) as ExtendedCapabilities;
}

const EXTRA_LENS = /ultra|wide|macro|depth|tele/i;
const REAR = /back|rear|environment/i;

// Phones with several rear cameras: the browser may pick the ultra wide one, which hardly focuses
// close up. Choose the main one, the camera that is listed first among the rear cameras.
async function mainRearCamera(stream: MediaStream): Promise<string | null> {
  const current = stream.getVideoTracks()[0]?.getSettings().deviceId;
  const rear = (await navigator.mediaDevices.enumerateDevices()).filter(
    (device) => device.kind === 'videoinput' && REAR.test(device.label),
  );
  if (rear.length < 2) return null;
  const [main] = rear
    .filter((device) => !EXTRA_LENS.test(device.label))
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
  return main && main.deviceId !== current ? main.deviceId : null;
}

async function tune(track: MediaStreamTrack | undefined) {
  if (!track) return;
  const capabilities = capabilitiesOf(track);
  const advanced: ExtendedConstraintSet[] = [];
  if (capabilities.focusMode?.includes('continuous')) advanced.push({ focusMode: 'continuous' });
  if (capabilities.zoom && capabilities.zoom.max >= ZOOM) {
    advanced.push({ zoom: Math.max(capabilities.zoom.min, ZOOM) });
  }
  if (advanced.length > 0) await track.applyConstraints({ advanced }).catch(() => undefined);
}

export function stopStream(stream: MediaStream) {
  stream.getTracks().forEach((track) => track.stop());
}

export async function openRearCamera(): Promise<MediaStream> {
  let stream = await navigator.mediaDevices.getUserMedia({ video: VIDEO });
  const better = await mainRearCamera(stream).catch(() => null);
  if (better) {
    try {
      const next = await navigator.mediaDevices.getUserMedia({
        video: { ...VIDEO, deviceId: { exact: better } },
      });
      stopStream(stream);
      stream = next;
    } catch {
      // keep the first camera
    }
  }
  await tune(stream.getVideoTracks()[0]);
  return stream;
}

export interface CameraFeatures {
  torch: boolean;
  tapFocus: boolean;
}

export function cameraFeatures(track: MediaStreamTrack | undefined): CameraFeatures {
  const capabilities = capabilitiesOf(track);
  return {
    torch: capabilities.torch === true,
    tapFocus: capabilities.focusMode?.includes('single-shot') === true,
  };
}

export async function setTorch(track: MediaStreamTrack, on: boolean): Promise<boolean> {
  try {
    await track.applyConstraints({ advanced: [{ torch: on } as ExtendedConstraintSet] });
    return true;
  } catch {
    return false;
  }
}

const REFOCUS_AFTER_MS = 1500;

// `x` and `y` are fractions of the picture (0 to 1). After the focus pass the camera goes back to
// continuous focus, otherwise it would stay where it was set.
export async function focusOn(track: MediaStreamTrack, x: number, y: number): Promise<void> {
  const capabilities = capabilitiesOf(track);
  const point: ExtendedConstraintSet = {
    focusMode: 'single-shot',
    pointsOfInterest: [{ x, y }],
  };
  await track.applyConstraints({ advanced: [point] }).catch(() => undefined);
  if (!capabilities.focusMode?.includes('continuous')) return;
  await new Promise((resolve) => window.setTimeout(resolve, REFOCUS_AFTER_MS));
  const again: ExtendedConstraintSet = { focusMode: 'continuous' };
  await track.applyConstraints({ advanced: [again] }).catch(() => undefined);
}
