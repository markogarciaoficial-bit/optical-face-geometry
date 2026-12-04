# optical-face-geometry

Client-side TypeScript engine for browser-based facial geometry analysis, physical millimeter calibration, 3D eyewear positioning, and colorimetry using MediaPipe Face Landmarker and Three.js.

Built to run **100% locally in the browser**—no facial images or landmark data need to leave the user's device.

## Core Modules

- `src/services/faceDetection.ts` — MediaPipe Face Landmarker wrapper for browser execution.
- `src/services/faceAnalysis.ts` — Facial ratio calculation, jawline/gonial angle estimation, and face shape classification.
- `src/services/faceShapeNormalization.ts` — Canonical face shape normalization utilities.
- `src/services/positioning3d.ts` — Three.js 3D transform calculations for aligning eyewear frames to facial landmarks.
- `src/services/colorAnalysis.ts` — Landmark-guided skin/contrast colorimetry engine.
- `src/utils/biometricPreprocessor.ts` — Calibrates normalized 2D coordinates into physical millimeter measurements.
- `src/types/biometric.ts` — Shared TypeScript interfaces for landmarks and analysis outputs.

## Quick Start

    npm install
    npm test

The test suite (`vitest`) currently includes **38 unit tests** covering facial proportion analysis, 3D frame transform math, and colorimetry logic.

## Roadmap

- [ ] Export a unified public entrypoint (`src/index.ts`) and build pipeline for npm distribution.
- [ ] Expand edge-case unit tests for iris fallback and extreme head pose angles.
- [ ] Add interactive browser playground and contribution guide.

## License

MIT
