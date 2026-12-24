import {fullLabel} from '../utils/ledgerMath';
import { authorizedFetch } from '../auth';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Camera,
  FileText,
  ImagePlus,
  Loader2,
  RefreshCw,
  RotateCcw,
  Video,
  X,
} from 'lucide-react';
import type { ScanExtractedData } from '../types/ledger';
import { compressImageFile } from '../utils/imageHelper';
import { MEASUREMENT_FIELDS } from '../utils/ledgerMath';
import { parseMeasurementText } from '../utils/measurementParser';

interface CameraScanViewProps {
  onApplyScanToForm: (data: ScanExtractedData) => void;
  onBackToRecords: () => void;
}

export function CameraScanView({ onApplyScanToForm, onBackToRecords }: CameraScanViewProps) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [isLiveCameraOpen, setIsLiveCameraOpen] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [isStartingCamera, setIsStartingCamera] = useState(false);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imagePayload, setImagePayload] = useState<{ base64: string; mimeType: string } | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<ScanExtractedData | null>(null);

  const [showTextPaste, setShowTextPaste] = useState(false);
  const [pastedText, setPastedText] = useState('');

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsLiveCameraOpen(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, [stopCameraStream]);

  const runServerScan = useCallback(async (payload: { base64: string; mimeType: string }) => {
    setIsScanning(true);
    setErrorMessage(null);
    setScanResult(null);

    try {
      const response = await authorizedFetch('/api/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: payload.base64,
          mimeType: payload.mimeType,
        }),
      });

      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(body?.error || 'Could not scan this page. Please try again or type manually.');
      }

      if (!body?.data) {
        throw new Error('No measurement details could be read from this image.');
      }

      setScanResult(body.data as ScanExtractedData);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to reach scan service. Please check your connection.',
      );
    } finally {
      setIsScanning(false);
    }
  }, []);

  const startLiveCamera = async (requestedFacing: 'environment' | 'user' = facingMode) => {
    setErrorMessage(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      // Gracefully fall back to native phone camera input if MediaDevices API is unavailable
      setErrorMessage('Live camera preview is not supported in this browser. Opening your camera picker instead.');
      cameraInputRef.current?.click();
      return;
    }

    stopCameraStream();
    setIsStartingCamera(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: requestedFacing },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });

      streamRef.current = stream;
      setFacingMode(requestedFacing);
      setPreviewUrl(null);
      setImagePayload(null);
      setScanResult(null);
      setIsLiveCameraOpen(true);

      // Attach stream once the <video> mounts
      window.requestAnimationFrame(() => {
        if (videoRef.current && streamRef.current) {
          videoRef.current.srcObject = streamRef.current;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setIsLiveCameraOpen(false);
      setErrorMessage(
        'Camera permission was blocked or no camera was found. You can still use "Take Photo" or "Choose Photo" below.',
      );
    } finally {
      setIsStartingCamera(false);
    }
  };

  const handleCaptureFrame = async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      setErrorMessage('Camera is still warming up. Wait a moment and tap Capture again.');
      return;
    }

    const maxDim = 1600;
    let width = video.videoWidth;
    let height = video.videoHeight;
    if (width > maxDim || height > maxDim) {
      const scale = maxDim / Math.max(width, height);
      width = Math.round(width * scale);
      height = Math.round(height * scale);
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    const base64 = dataUrl.split(',')[1] ?? '';

    stopCameraStream();
    const payload = { base64, mimeType: 'image/jpeg' };
    setPreviewUrl(dataUrl);
    setImagePayload(payload);
    // Immediately read & parse so Mother saves taps
    await runServerScan(payload);
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    stopCameraStream();
    setErrorMessage(null);
    setScanResult(null);

    try {
      const compressed = await compressImageFile(file);
      const payload = { base64: compressed.base64, mimeType: compressed.mimeType };
      setPreviewUrl(compressed.dataUrl);
      setImagePayload(payload);
      // Auto-parse right after choosing/capturing a photo
      await runServerScan(payload);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not open this photo. Please try another picture.',
      );
    }
  };

  const handleParsePastedText = () => {
    if (!pastedText.trim()) {
      setErrorMessage('Paste or type the measurement text first.');
      return;
    }
    setErrorMessage(null);
    const parsed = parseMeasurementText(pastedText);
    setScanResult(parsed);
  };

  const handleReset = () => {
    stopCameraStream();
    setPreviewUrl(null);
    setImagePayload(null);
    setScanResult(null);
    setErrorMessage(null);
  };

  const detectedMeasurements = scanResult
    ? MEASUREMENT_FIELDS.filter((f) => Boolean(scanResult.measurements?.[f.key]?.trim()))
    : [];

  return (
    <section className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 pt-6 pb-10">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-[30px] sm:text-[36px] font-semibold tracking-tight text-ink text-balance">
            Scan Register Page
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Take a picture of your measurement sheet — sizes auto-parse and pre-fill the form for you.
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToRecords}
          className="self-start sm:self-auto min-h-[40px] text-sm font-medium text-accent hover:underline cursor-pointer"
        >
          Back to Records
        </button>
      </div>

      {/* Hidden file inputs for native mobile camera & gallery fallback */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileSelected}
        tabIndex={-1}
        aria-hidden="true"
        className="hidden"
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileSelected}
        tabIndex={-1}
        aria-hidden="true"
        className="hidden"
      />

      {/* Live MediaDevices Camera Viewfinder */}
      {isLiveCameraOpen && (
        <div className="mt-6 overflow-hidden rounded-3xl border border-line-strong bg-[#161412] text-white shadow-lg">
          <div className="relative aspect-[3/4] sm:aspect-[4/3] w-full overflow-hidden bg-black">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="h-full w-full object-cover"
            />
            {/* Page framing guide corners */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-6 sm:inset-10 rounded-2xl border border-white/40"
            />
            <button
              type="button"
              onClick={stopCameraStream}
              aria-label="Close camera"
              className="absolute right-3 top-3 flex h-[44px] w-[44px] items-center justify-center rounded-full bg-black/55 text-white hover:bg-black/75 cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 px-5 py-4 bg-[#161412]">
            <button
              type="button"
              onClick={() => startLiveCamera(facingMode === 'environment' ? 'user' : 'environment')}
              aria-label="Switch camera"
              className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-white/20 px-3 text-sm font-medium text-white hover:bg-surface/10 cursor-pointer"
            >
              <RefreshCw className="h-4 w-4 sm:mr-1.5" aria-hidden="true" />
              <span className="hidden sm:inline">Flip</span>
            </button>

            <button
              type="button"
              onClick={handleCaptureFrame}
              className="inline-flex min-h-[54px] flex-1 max-w-[240px] items-center justify-center gap-2 rounded-2xl bg-accent px-6 text-[16px] font-semibold text-accent-fg hover:opacity-90 active:scale-[0.98] cursor-pointer"
            >
              <Camera className="h-5 w-5" aria-hidden="true" />
              <span>Capture &amp; Read</span>
            </button>

            <button
              type="button"
              onClick={stopCameraStream}
              className="min-h-[48px] rounded-xl px-3 text-sm font-medium text-white/85 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Initial Capture Launcher */}
      {!isLiveCameraOpen && !previewUrl && (
        <div className="mt-6 rounded-3xl border border-line bg-surface p-6 sm:p-10 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-accent-tint text-accent">
            <Camera className="h-8 w-8" strokeWidth={1.75} aria-hidden="true" />
          </div>

          <h2 className="mt-4 font-display text-[22px] font-semibold text-ink">
            Point Your Camera at the Measurement Sheet
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-ink-muted text-balance">
            Once you snap a picture, the app reads the serial number, customer details, and measurements automatically so you can review and save.
          </p>

          <div className="mx-auto mt-6 flex max-w-lg flex-col gap-3">
            <button
              type="button"
              onClick={() => startLiveCamera('environment')}
              disabled={isStartingCamera}
              className="inline-flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-2xl bg-accent px-6 text-[16px] font-semibold text-accent-fg shadow-sm transition-colors hover:bg-accent-dark active:scale-[0.98] disabled:opacity-70 cursor-pointer"
            >
              {isStartingCamera ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                  <span>Opening camera...</span>
                </>
              ) : (
                <>
                  <Video className="h-5 w-5" aria-hidden="true" />
                  <span>Open Live Camera</span>
                </>
              )}
            </button>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-muted cursor-pointer"
              >
                <Camera className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>Take Photo (Native)</span>
              </button>

              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-muted cursor-pointer"
              >
                <ImagePlus className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>Choose Photo</span>
              </button>
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="mx-auto mt-5 flex max-w-lg items-start gap-2.5 rounded-xl border border-danger-border bg-danger-bg p-3.5 text-left text-sm text-danger"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <p>{errorMessage}</p>
            </div>
          )}
        </div>
      )}

      {/* Captured Photo & Parsed Result View */}
      {!isLiveCameraOpen && (previewUrl || scanResult) && (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Left: Photo preview & actions */}
          {previewUrl && (
            <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
              <div className="overflow-hidden rounded-xl border border-line bg-surface-muted">
                <img
                  src={previewUrl}
                  alt="Captured measurement register page"
                  className="w-full max-h-[380px] object-contain"
                />
              </div>

              <div className="mt-4 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => imagePayload && runServerScan(imagePayload)}
                  disabled={isScanning || !imagePayload}
                  className="flex-1 inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-fg transition-colors hover:bg-accent-dark disabled:opacity-70 cursor-pointer"
                >
                  {isScanning ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Reading page...</span>
                    </>
                  ) : (
                    <>
                      <RefreshCw className="h-4 w-4" aria-hidden="true" />
                      <span>Read Again</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleReset}
                  disabled={isScanning}
                  className="inline-flex min-h-[50px] items-center justify-center gap-1.5 rounded-xl border border-line-strong bg-surface px-4 text-sm font-medium text-ink hover:bg-surface-muted disabled:opacity-60 cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>New Photo</span>
                </button>
              </div>
            </div>
          )}

          {/* Right: Parsed details ready to pre-fill form */}
          <div
            className={`rounded-2xl border border-line bg-surface p-5 sm:p-6 flex flex-col ${
              previewUrl ? '' : 'lg:col-span-2'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-ink">
                Parsed Measurements
              </h2>
              {!previewUrl && scanResult && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="text-xs font-medium text-accent hover:underline cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 rounded-xl border border-danger-border bg-danger-bg p-4 text-sm text-danger"
              >
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                <p>{errorMessage}</p>
              </div>
            )}

            {isScanning && (
              <div className="mt-6 flex flex-1 flex-col items-center justify-center py-8 text-center">
                <Loader2 className="h-8 w-8 animate-spin text-accent" aria-hidden="true" />
                <p className="mt-3 text-sm font-medium text-ink">
                  Reading handwritten sizes...
                </p>
                <p className="mt-1 text-xs text-ink-soft">This usually takes a few seconds.</p>
              </div>
            )}

            {!isScanning && !scanResult && !errorMessage && (
              <p className="mt-4 text-sm leading-relaxed text-ink-muted">
                Tap <strong>Read Again</strong> or paste OCR text below to pull customer info and sizes into the form.
              </p>
            )}

            {!isScanning && scanResult && (
              <div className="mt-4 flex flex-1 flex-col justify-between gap-5">
                <div className="space-y-4">
                  <dl className="grid grid-cols-2 gap-3 text-sm">
                    <div className="rounded-xl bg-paper px-3 py-2">
                      <dt className="text-xs text-ink-soft">Serial #</dt>
                      <dd className="mt-0.5 font-mono font-semibold text-ink tabular-nums">
                        {scanResult.serialNumber ?? '—'}
                      </dd>
                    </div>
                    <div className="rounded-xl bg-paper px-3 py-2">
                      <dt className="text-xs text-ink-soft">Garment</dt>
                      <dd className="mt-0.5 font-medium text-ink truncate">
                        {scanResult.garmentType || '—'}
                      </dd>
                    </div>
                    <div className="rounded-xl bg-paper px-3 py-2 col-span-2 sm:col-span-1">
                      <dt className="text-xs text-ink-soft">Name</dt>
                      <dd className="mt-0.5 font-medium text-ink">
                        {scanResult.name || '—'}
                      </dd>
                    </div>
                    <div className="rounded-xl bg-paper px-3 py-2 col-span-2 sm:col-span-1">
                      <dt className="text-xs text-ink-soft">Phone</dt>
                      <dd className="mt-0.5 font-mono font-medium text-ink tabular-nums">
                        {scanResult.phone || '—'}
                      </dd>
                    </div>
                  </dl>

                  {detectedMeasurements.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold text-ink-muted pb-1.5 border-b border-line">
                        Found {detectedMeasurements.length} measurements
                      </p>
                      <dl className="mt-2.5 grid grid-cols-2 gap-2 text-sm">
                        {detectedMeasurements.map((field) => (
                          <div
                            key={field.key}
                            className="flex items-center justify-between rounded-lg bg-paper px-3 py-2"
                          >
                            <dt className="text-sm text-ink-muted break-words pr-2">{fullLabel(field)}</dt>
                            <dd className="font-mono font-semibold text-ink tabular-nums">
                              {scanResult.measurements[field.key]}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  )}

                  {scanResult.notes && (
                    <p className="rounded-xl bg-paper px-3 py-2.5 text-sm text-ink">
                      <span className="font-medium text-ink-muted">Notes: </span>
                      {scanResult.notes}
                    </p>
                  )}

                  {scanResult.confidenceNote && (
                    <p className="text-xs text-accent bg-accent-tint rounded-xl px-3 py-2">
                      {scanResult.confidenceNote}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onApplyScanToForm(scanResult)}
                  className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-ink px-5 text-[15px] font-semibold text-paper transition-colors hover:opacity-90 cursor-pointer"
                >
                  <span>Pre-fill Into Form &amp; Review</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Lightweight offline text parser (Google Lens / phone Live Text fallback) */}
      <div className="mt-6 rounded-2xl border border-line bg-surface p-5">
        <button
          type="button"
          onClick={() => setShowTextPaste((prev) => !prev)}
          aria-expanded={showTextPaste}
          className="flex w-full min-h-[44px] items-center justify-between gap-3 text-left cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <FileText className="h-5 w-5 text-accent shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold text-[15px] text-ink">
                Paste Copied Text (Works Offline)
              </p>
              <p className="text-xs text-ink-muted">
                Copied text from Google Lens, phone camera, or WhatsApp? Parse it straight into the form.
              </p>
            </div>
          </div>
          <span className="text-xs font-medium text-accent whitespace-nowrap shrink-0">
            {showTextPaste ? 'Hide' : 'Open'}
          </span>
        </button>

        {showTextPaste && (
          <div className="mt-4 border-t border-line pt-4 space-y-3">
            <label htmlFor="ocr-paste-input" className="sr-only">
              Paste measurement text
            </label>
            <textarea
              id="ocr-paste-input"
              rows={4}
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder={'Example:\n#3463\nSunita Verma\n98201 44510\nL 43, Ch 38.5, W 33, H 41, Sh 14.5, Baju 17/11'}
              className="w-full rounded-xl border border-line-strong bg-paper p-3.5 font-mono text-sm text-ink placeholder:text-ink-placeholder focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
            <button
              type="button"
              onClick={handleParsePastedText}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-ink px-5 text-sm font-medium text-paper hover:opacity-90 cursor-pointer"
            >
              <span>Parse Text &amp; Preview</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* Practical photo guidance */}
      <div className="mt-8 grid grid-cols-1 gap-4 border-t border-line pt-6 sm:grid-cols-3 text-sm">
        <div>
          <p className="font-semibold text-ink">01. Bright, flat light</p>
          <p className="mt-1 text-ink-muted">
            Place the register flat near a window or room light so shadows do not hide digits.
          </p>
        </div>
        <div>
          <p className="font-semibold text-ink">02. One page per photo</p>
          <p className="mt-1 text-ink-muted">
            Keep the serial number, customer name, phone, and all size lines inside the frame.
          </p>
        </div>
        <div>
          <p className="font-semibold text-ink">03. Quick human check</p>
          <p className="mt-1 text-ink-muted">
            Handwritten 3, 5, 6, and 8 can look alike — confirm them on the form before saving.
          </p>
        </div>
      </div>
    </section>
  );
}
