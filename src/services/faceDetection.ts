import {
  FaceLandmarker,
  FilesetResolver,
  type FaceLandmarkerResult,
} from '@mediapipe/tasks-vision';

let faceLandmarker: FaceLandmarker | null = null;
let isInitializing = false;
let lastVideoTime = -1;

export async function initFaceDetection(): Promise<void> {
  if (faceLandmarker || isInitializing) return;
  isInitializing = true;

  try {
    const vision = await FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
    );

    faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath:
          'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
        delegate: 'GPU',
      },
      outputFaceBlendshapes: false,
      runningMode: 'VIDEO',
      numFaces: 1,
    });
    console.log('✅ MediaPipe FaceLandmarker listo');
  } catch (err) {
    console.error('❌ Error iniciando MediaPipe:', err);
    // Fallback: CPU delegate
    try {
      const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
      );
      faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
          delegate: 'CPU',
        },
        outputFaceBlendshapes: false,
        runningMode: 'VIDEO',
        numFaces: 1,
      });
      console.log('✅ MediaPipe listo (CPU fallback)');
    } catch (fallbackErr) {
      console.error('❌ MediaPipe CPU fallback también falló:', fallbackErr);
    }
  } finally {
    isInitializing = false;
  }
}

export function detectFaceInFrame(video: HTMLVideoElement): FaceLandmarkerResult | null {
  if (!faceLandmarker || video.readyState < 2) return null;

  const nowMs = performance.now();
  if (Math.abs(nowMs - lastVideoTime) < 16) return null; // max 60fps
  lastVideoTime = nowMs;

  try {
    return faceLandmarker.detectForVideo(video, nowMs);
  } catch {
    return null;
  }
}

export function isDetectorReady(): boolean {
  return faceLandmarker !== null;
}

export function disposeFaceDetector(): void {
  faceLandmarker?.close();
  faceLandmarker = null;
  lastVideoTime = -1;
}
