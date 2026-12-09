import { useCallback, useEffect, useRef, useState } from 'react';

export type CameraStatus =
  | 'idle'
  | 'requesting'
  | 'ready'
  | 'denied'
  | 'no-camera'
  | 'unsupported'
  | 'error';

export type FacingMode = 'environment' | 'user';

export function useCamera(enabled: boolean) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<CameraStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [facingMode, setFacingMode] = useState<FacingMode>('environment');
  const [hasMultipleCameras, setHasMultipleCameras] = useState<boolean>(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setStatus('idle');
  }, []);

  const startCamera = useCallback(
    async (targetFacing: FacingMode) => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setStatus('unsupported');
        setErrorMessage('This browser does not allow live camera access. Upload a photo or use a sample instead.');
        return;
      }

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }

      setStatus('requesting');
      setErrorMessage('');

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: {
              facingMode: { ideal: targetFacing },
              width: { ideal: 1920 },
              height: { ideal: 1080 },
            },
          });
        } catch (constraintErr: unknown) {
          const constraintName = constraintErr instanceof Error ? constraintErr.name : '';
          // Fallback to generic camera if exact facingMode fails on desktop webcams
          if (
            constraintName === 'OverconstrainedError' ||
            constraintName === 'ConstraintNotSatisfiedError'
          ) {
            stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: true });
          } else {
            throw constraintErr;
          }
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }

        try {
          const devices = await navigator.mediaDevices.enumerateDevices();
          const videoInputs = devices.filter((d) => d.kind === 'videoinput');
          setHasMultipleCameras(videoInputs.length > 1);
        } catch {
          setHasMultipleCameras(false);
        }

        setStatus('ready');
      } catch (err: unknown) {
        const name = err instanceof Error ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setStatus('denied');
          setErrorMessage(
            'Camera permission was blocked. Tap the lock or camera icon in your browser address bar, allow camera access, then retry — or upload a photo below.'
          );
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setStatus('no-camera');
          setErrorMessage(
            'No camera was detected on this device. You can still upload a photo from your library or try one of the three sample shots.'
          );
        } else {
          setStatus('error');
          setErrorMessage(
            'Could not start the camera stream (another app may be using it). Close other camera tabs and retry, or upload a photo.'
          );
        }
      }
    },
    []
  );

  useEffect(() => {
    if (!enabled) {
      stopCamera();
      return;
    }

    startCamera(facingMode);

    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };
  }, [enabled, facingMode, startCamera, stopCamera]);

  const switchCamera = useCallback(() => {
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  }, []);

  const retryCamera = useCallback(() => {
    startCamera(facingMode);
  }, [facingMode, startCamera]);

  return {
    videoRef,
    status,
    errorMessage,
    facingMode,
    hasMultipleCameras,
    switchCamera,
    retryCamera,
    stopCamera,
  };
}
