import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderElement } from '../test/render.tsx';
import { BarcodeScanner } from './BarcodeScanner.tsx';

const reader = vi.hoisted(() => ({
  decodeFromStream: vi.fn(),
  decodeFromImageUrl: vi.fn(),
  decodeFromCanvas: vi.fn(),
}));

vi.mock('@zxing/browser', () => ({
  BrowserMultiFormatReader: class {
    constructor() {
      return reader;
    }
  },
}));
vi.mock('@zxing/library', () => ({
  BarcodeFormat: { EAN_13: 1, EAN_8: 2, UPC_A: 3, UPC_E: 4 },
  DecodeHintType: { POSSIBLE_FORMATS: 5, TRY_HARDER: 3 },
}));

const result = (text: string) => ({ getText: () => text });

beforeEach(() => {
  window.localStorage.clear();
  reader.decodeFromStream.mockReset();
  reader.decodeFromImageUrl.mockReset();
  reader.decodeFromCanvas.mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

interface FakeDevice {
  kind: string;
  label: string;
  deviceId: string;
}

function withCamera(
  options: {
    current?: string;
    capabilities?: Record<string, unknown>;
    devices?: FakeDevice[];
  } = {},
) {
  const track = {
    stop: vi.fn(),
    getSettings: () => ({ deviceId: options.current ?? 'main' }),
    getCapabilities: () => options.capabilities ?? {},
    applyConstraints: vi.fn().mockResolvedValue(undefined),
  };
  const stream = { getTracks: () => [track], getVideoTracks: () => [track] };
  const getUserMedia = vi.fn().mockResolvedValue(stream);
  const vibrate = vi.fn();
  vi.stubGlobal('navigator', {
    mediaDevices: {
      getUserMedia,
      enumerateDevices: vi.fn().mockResolvedValue(options.devices ?? []),
    },
    vibrate,
  });
  return { track, getUserMedia, vibrate };
}

function withNativeDetector(detect: (source: unknown) => Promise<{ rawValue: string }[]>) {
  vi.stubGlobal(
    'BarcodeDetector',
    class {
      static getSupportedFormats = async () => ['ean_13', 'ean_8', 'qr_code'];
      detect = detect;
    },
  );
}

function withBitmap(width: number, height = 3000) {
  const close = vi.fn();
  vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width, height, close }));
  return close;
}

function withRearCameras() {
  const cameras: Record<string, Record<string, unknown>> = {
    wide: { focusMode: ['manual'] },
    main: { torch: true, focusMode: ['manual', 'continuous'] },
    tele: { focusMode: ['manual'] },
  };
  const open: { id: string; stop: ReturnType<typeof vi.fn> }[] = [];
  const getUserMedia = vi.fn(async (constraints: MediaStreamConstraints) => {
    const requested = constraints.video as { deviceId?: { exact: string } };
    const id = requested.deviceId?.exact ?? 'wide';
    const track = {
      label: id,
      stop: vi.fn(),
      getSettings: () => ({ deviceId: id }),
      getCapabilities: () => cameras[id],
      applyConstraints: vi.fn().mockResolvedValue(undefined),
    };
    open.push({ id, stop: track.stop });
    return { getTracks: () => [track], getVideoTracks: () => [track] };
  });
  vi.stubGlobal('navigator', {
    mediaDevices: {
      getUserMedia,
      enumerateDevices: vi.fn().mockResolvedValue([
        { kind: 'videoinput', label: 'camera 2, facing back', deviceId: 'wide' },
        { kind: 'videoinput', label: 'camera 4, facing back', deviceId: 'tele' },
        { kind: 'videoinput', label: 'camera 0, facing back', deviceId: 'main' },
        { kind: 'videoinput', label: 'camera 1, facing front', deviceId: 'front' },
      ]),
    },
  });
  return { open };
}

describe('BarcodeScanner', () => {
  it('says why the live camera is missing and keeps the photo option', () => {
    renderElement(<BarcodeScanner onDetected={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Camera' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Camera')).not.toBeInTheDocument();
    expect(screen.getByText(/needs a secure connection/)).toBeInTheDocument();
    expect(screen.getByText('Photo or file')).toBeInTheDocument();
  });

  it('falls back to the phone camera app when the live camera is unavailable', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    renderElement(<BarcodeScanner onDetected={vi.fn()} />);
    expect(screen.getByLabelText('Camera')).toHaveAttribute('capture', 'environment');
    expect(screen.getByLabelText('Photo or file')).not.toHaveAttribute('capture');
  });

  it('offers one camera control with a live camera, and no second one on a phone', () => {
    withCamera();
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    renderElement(<BarcodeScanner onDetected={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Camera' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Camera')).not.toBeInTheDocument();
  });

  it('asks for the rear camera and reports a valid code once', async () => {
    const { getUserMedia, vibrate, track } = withCamera();
    const stop = vi.fn();
    let onResult: (value: unknown) => void = () => undefined;
    reader.decodeFromStream.mockImplementation(async (_stream, _video, callback) => {
      onResult = callback;
      return { stop };
    });
    const onDetected = vi.fn();
    renderElement(<BarcodeScanner onDetected={onDetected} />);
    await userEvent.click(screen.getByRole('button', { name: 'Camera' }));
    await waitFor(() => expect(reader.decodeFromStream).toHaveBeenCalled());
    expect(getUserMedia).toHaveBeenCalledWith({
      video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
    });
    expect(screen.getByText(/Hold the barcode steady/)).toBeInTheDocument();

    onResult(result('1234567890123'));
    expect(onDetected).not.toHaveBeenCalled();
    onResult(undefined);
    onResult(result('2999999999779'));
    expect(onDetected).toHaveBeenCalledWith('2999999999779');
    expect(vibrate).toHaveBeenCalled();
    expect(stop).toHaveBeenCalled();
    expect(track.stop).toHaveBeenCalled();
  });

  it('tells the user when the camera cannot be started', async () => {
    const { getUserMedia } = withCamera();
    getUserMedia.mockRejectedValue(new Error('denied'));
    renderElement(<BarcodeScanner onDetected={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Camera' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('could not be started');
  });

  it('reads a code from a photo', async () => {
    reader.decodeFromImageUrl.mockResolvedValue(result('2999999999779'));
    const onDetected = vi.fn();
    renderElement(<BarcodeScanner onDetected={onDetected} />);
    const input = screen.getByLabelText('Photo or file');
    await userEvent.upload(input, new File(['x'], 'code.png', { type: 'image/png' }));
    await waitFor(() => expect(onDetected).toHaveBeenCalledWith('2999999999779'));
    expect(reader.decodeFromImageUrl.mock.calls[0]![0]).toMatch(/^data:image\/png;base64,/);
  });

  it('uses the built-in detector for the live camera when the browser has one', async () => {
    const { getUserMedia, track } = withCamera();
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    let calls = 0;
    withNativeDetector(async () => (++calls < 3 ? [] : [{ rawValue: '2999999999779' }]));
    const onDetected = vi.fn();
    renderElement(<BarcodeScanner onDetected={onDetected} />);
    await userEvent.click(screen.getByRole('button', { name: 'Camera' }));
    await waitFor(() => expect(onDetected).toHaveBeenCalledWith('2999999999779'), {
      timeout: 3000,
    });
    expect(getUserMedia).toHaveBeenCalledWith({
      video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
    });
    expect(reader.decodeFromStream).not.toHaveBeenCalled();
    expect(track.stop).toHaveBeenCalled();
  });

  it('picks the rear camera that has a torch and continuous focus', async () => {
    const { open } = withRearCameras();
    reader.decodeFromStream.mockResolvedValue({ stop: vi.fn() });
    renderElement(<BarcodeScanner onDetected={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Camera' }));
    expect(await screen.findByRole('button', { name: 'Flashlight' })).toBeInTheDocument();
    expect(open.map((entry) => entry.id)).toEqual(['wide', 'main']);
    expect(open[0]!.stop).toHaveBeenCalled();
    expect(open[1]!.stop).not.toHaveBeenCalled();
  });

  it('opens the camera that worked last time directly', async () => {
    const { open } = withRearCameras();
    reader.decodeFromStream.mockResolvedValue({ stop: vi.fn() });
    const { unmount } = renderElement(<BarcodeScanner onDetected={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Camera' }));
    await screen.findByRole('button', { name: 'Flashlight' });
    unmount();
    open.length = 0;
    renderElement(<BarcodeScanner onDetected={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Camera' }));
    await screen.findByRole('button', { name: 'Flashlight' });
    expect(open.map((entry) => entry.id)).toEqual(['main']);
  });

  it('keeps the camera it got when there is only one rear camera', async () => {
    const { getUserMedia } = withCamera({
      devices: [{ kind: 'videoinput', label: 'camera2 0, facing back', deviceId: 'main' }],
    });
    reader.decodeFromStream.mockResolvedValue({ stop: vi.fn() });
    renderElement(<BarcodeScanner onDetected={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Camera' }));
    await waitFor(() => expect(reader.decodeFromStream).toHaveBeenCalled());
    expect(getUserMedia).toHaveBeenCalledTimes(1);
  });

  it('asks for continuous focus and a little zoom when the camera can do it', async () => {
    const { track } = withCamera({
      capabilities: { focusMode: ['manual', 'continuous'], zoom: { min: 1, max: 8, step: 0.1 } },
    });
    reader.decodeFromStream.mockResolvedValue({ stop: vi.fn() });
    renderElement(<BarcodeScanner onDetected={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Camera' }));
    await waitFor(() => expect(reader.decodeFromStream).toHaveBeenCalled());
    expect(track.applyConstraints).toHaveBeenCalledWith({
      advanced: [{ focusMode: 'continuous' }, { zoom: 1.5 }],
    });
  });

  it('does not touch focus or zoom when the camera cannot change them', async () => {
    const { track } = withCamera();
    reader.decodeFromStream.mockResolvedValue({ stop: vi.fn() });
    renderElement(<BarcodeScanner onDetected={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Camera' }));
    await waitFor(() => expect(reader.decodeFromStream).toHaveBeenCalled());
    expect(track.applyConstraints).not.toHaveBeenCalled();
  });

  it('offers a flashlight button only when the camera has a torch', async () => {
    const { track } = withCamera({ capabilities: { torch: true } });
    reader.decodeFromStream.mockResolvedValue({ stop: vi.fn() });
    renderElement(<BarcodeScanner onDetected={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Camera' }));
    const torch = await screen.findByRole('button', { name: 'Flashlight' });
    expect(torch).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(torch);
    expect(track.applyConstraints).toHaveBeenLastCalledWith({ advanced: [{ torch: true }] });
    await waitFor(() => expect(torch).toHaveAttribute('aria-pressed', 'true'));
    await userEvent.click(torch);
    expect(track.applyConstraints).toHaveBeenLastCalledWith({ advanced: [{ torch: false }] });
  });

  it('has no flashlight button without a torch', async () => {
    withCamera();
    reader.decodeFromStream.mockResolvedValue({ stop: vi.fn() });
    renderElement(<BarcodeScanner onDetected={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Camera' }));
    await screen.findByLabelText('Camera view');
    expect(screen.queryByRole('button', { name: 'Flashlight' })).not.toBeInTheDocument();
  });

  it('focuses where the person taps when the camera supports it', async () => {
    const { track } = withCamera({ capabilities: { focusMode: ['single-shot', 'continuous'] } });
    reader.decodeFromStream.mockResolvedValue({ stop: vi.fn() });
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 200,
      height: 100,
    } as DOMRect);
    renderElement(<BarcodeScanner onDetected={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Camera' }));
    fireEvent.click(await screen.findByLabelText('Camera view'), { clientX: 100, clientY: 25 });
    await waitFor(() =>
      expect(track.applyConstraints).toHaveBeenCalledWith({
        advanced: [{ focusMode: 'single-shot', pointsOfInterest: [{ x: 0.5, y: 0.25 }] }],
      }),
    );
  });

  it('ignores taps when the camera cannot focus on a point', async () => {
    const { track } = withCamera();
    reader.decodeFromStream.mockResolvedValue({ stop: vi.fn() });
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 200,
      height: 100,
    } as DOMRect);
    renderElement(<BarcodeScanner onDetected={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Camera' }));
    fireEvent.click(await screen.findByLabelText('Camera view'), { clientX: 100, clientY: 50 });
    expect(track.applyConstraints).not.toHaveBeenCalled();
  });

  it('suggests what to try when nothing is detected for a while', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      withCamera();
      reader.decodeFromStream.mockResolvedValue({ stop: vi.fn() });
      renderElement(<BarcodeScanner onDetected={vi.fn()} />);
      await userEvent
        .setup({ advanceTimers: vi.advanceTimersByTime })
        .click(screen.getByRole('button', { name: 'Camera' }));
      await waitFor(() => expect(reader.decodeFromStream).toHaveBeenCalled());
      expect(screen.queryByText(/Nothing detected yet/)).not.toBeInTheDocument();
      await act(() => vi.advanceTimersByTimeAsync(15_000));
      expect(screen.getByText(/Nothing detected yet/)).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('reads a photo with the built-in detector first', async () => {
    const close = withBitmap(4000);
    withNativeDetector(async () => [{ rawValue: '2999999999779' }]);
    const onDetected = vi.fn();
    renderElement(<BarcodeScanner onDetected={onDetected} />);
    await userEvent.upload(
      screen.getByLabelText('Photo or file'),
      new File(['x'], 'code.png', { type: 'image/png' }),
    );
    await waitFor(() => expect(onDetected).toHaveBeenCalledWith('2999999999779'));
    expect(reader.decodeFromCanvas).not.toHaveBeenCalled();
    expect(close).toHaveBeenCalled();
  });

  it('tries a large photo at smaller sizes until one of them can be read', async () => {
    withBitmap(4000);
    const widths: number[] = [];
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    reader.decodeFromCanvas.mockImplementation((canvas: HTMLCanvasElement) => {
      widths.push(canvas.width);
      if (widths.length < 3) throw new Error('no code');
      return result('2999999999779');
    });
    const onDetected = vi.fn();
    renderElement(<BarcodeScanner onDetected={onDetected} />);
    await userEvent.upload(
      screen.getByLabelText('Photo or file'),
      new File(['x'], 'code.png', { type: 'image/png' }),
    );
    await waitFor(() => expect(onDetected).toHaveBeenCalledWith('2999999999779'));
    expect(widths).toEqual([2400, 1600, 1000]);
  });

  it('reports a photo without a readable code', async () => {
    reader.decodeFromImageUrl.mockRejectedValue(new Error('no code'));
    const onDetected = vi.fn();
    renderElement(<BarcodeScanner onDetected={onDetected} />);
    await userEvent.upload(
      screen.getByLabelText('Photo or file'),
      new File(['x'], 'code.png', { type: 'image/png' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('No barcode could be read');
    expect(onDetected).not.toHaveBeenCalled();
  });
});
