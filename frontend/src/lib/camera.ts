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

const REAR = /back|rear|environment/i;

// Phones with several rear cameras: the browser may pick one without flash and autofocus (the ultra
// wide one, on some Samsung phones even a lens that only reports manual focus).
const FULL_SCORE = 3;

function score(track: MediaStreamTrack | undefined): number {
  const capabilities = capabilitiesOf(track);
  return (capabilities.torch ? 2 : 0) + (capabilities.focusMode?.includes('continuous') ? 1 : 0);
}

async function rearCameraIds(): Promise<string[]> {
  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices
    .filter((device) => device.kind === 'videoinput' && REAR.test(device.label))
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }))
    .map((device) => device.deviceId);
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

const SAVED_CAMERA = 'foodlog.camera';

function savedCamera(): string | null {
  try {
    return window.localStorage.getItem(SAVED_CAMERA);
  } catch {
    return null;
  }
}

function saveCamera(id: string | undefined) {
  if (!id) return;
  try {
    window.localStorage.setItem(SAVED_CAMERA, id);
  } catch {
    // remembering is only a speed-up
  }
}

function openCamera(id?: string | null): Promise<MediaStream> {
  const video = id ? { ...VIDEO, deviceId: { exact: id } } : VIDEO;
  return navigator.mediaDevices.getUserMedia({ video });
}

async function finish(stream: MediaStream): Promise<MediaStream> {
  const track = stream.getVideoTracks()[0];
  await tune(track);
  if (score(track) === FULL_SCORE) saveCamera(track?.getSettings().deviceId);
  return stream;
}

// Starting a camera takes about a second on phones, so the one that worked last time is opened
// directly. Otherwise each rear camera is tried in turn: most phones cannot keep two open at
// once, so a camera that is not good enough is closed before the next one starts.
export async function openRearCamera(): Promise<MediaStream> {
  const first = await openCamera(savedCamera()).catch(() => openCamera());
  const firstTrack = first.getVideoTracks()[0];
  let best = { id: firstTrack?.getSettings().deviceId, score: score(firstTrack) };
  const others =
    best.score === FULL_SCORE
      ? []
      : (await rearCameraIds().catch(() => [])).filter((id) => id !== best.id);
  if (others.length === 0) return finish(first);
  stopStream(first);
  for (const id of others) {
    try {
      const candidate = await openCamera(id);
      const candidateTrack = candidate.getVideoTracks()[0];
      const candidateScore = score(candidateTrack);
      if (candidateScore === FULL_SCORE) return finish(candidate);
      stopStream(candidate);
      if (candidateScore > best.score) best = { id, score: candidateScore };
    } catch {
      // a camera that cannot be opened is skipped
    }
  }
  return finish(await openCamera(best.id).catch(() => openCamera()));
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
