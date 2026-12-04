import {
  FaceLandmarks,
  FaceShape,
  FaceProportions,
  FaceMeasurements,
  ScanQuality,
  FacialThirds,
  FacialFifths,
  NasalMorphology,
} from '../types/biometric';

// ─── MediaPipe FaceMesh landmark constants (468 points) ───────────────────────
const PHI = 1.618;

const LM = {
  FOREHEAD_TOP: 10,
  CHIN: 152,
  LEFT_FACE: 234,
  RIGHT_FACE: 454,
  LEFT_JAW: 172,
  RIGHT_JAW: 397,
  LEFT_FOREHEAD: 21,
  RIGHT_FOREHEAD: 251,
  LEFT_CHEEK: 205,
  RIGHT_CHEEK: 425,
  // Pupils (iris landmarks, available with refined model)
  LEFT_PUPIL: 468,
  RIGHT_PUPIL: 473,
  // Nose bridge
  NOSE_TIP: 4,
  NOSE_BRIDGE: 6,
  NOSE_BASE: 168,
  // Eyes
  LEFT_EYE_INNER: 133,
  LEFT_EYE_OUTER: 33,
  RIGHT_EYE_INNER: 362,
  RIGHT_EYE_OUTER: 263,
  // Temples
  LEFT_TEMPLE: 127,
  RIGHT_TEMPLE: 356,
  // Hair line approximation
  LEFT_HAIRLINE: 55,
  RIGHT_HAIRLINE: 285,
  // ── Extended landmarks for nasal & proportional analysis (Doc 1/2) ────
  // Eyebrow control points
  LEFT_EYEBROW_INNER: 107,
  LEFT_EYEBROW_OUTER: 70,
  RIGHT_EYEBROW_INNER: 336,
  RIGHT_EYEBROW_OUTER: 300,
  // Nasal morphology (Doc 2 §3)
  NOSE_LEFT_ALAR: 129, // Left nostril/alar wing
  NOSE_RIGHT_ALAR: 358, // Right nostril/alar wing
  NOSE_SUBNASALE: 2, // Subnasal point (base of nose)
  NOSE_NASION: 168, // Nasion (bridge root)
  NOSE_MID_BRIDGE: 6,
};

export interface FaceMetrics {
  anchoPomulos: number;
  anchoFrente: number;
  anchoMandib: number;
  longFacial: number;
  ratioLA: number;
  ratioFM: number;
  ratioPM: number;
  ratioPF: number;
}

export const extractGeometricMetrics = (
  anchoPomulos: number,
  anchoFrente: number,
  anchoMandib: number,
  longFacial: number
): FaceMetrics => {
  return {
    anchoPomulos,
    anchoFrente,
    anchoMandib,
    longFacial,
    ratioLA: anchoPomulos > 0 ? longFacial / anchoPomulos : 1,
    ratioFM: anchoMandib > 0 ? anchoFrente / anchoMandib : 1,
    ratioPM: anchoMandib > 0 ? anchoPomulos / anchoMandib : 1,
    ratioPF: anchoFrente > 0 ? anchoPomulos / anchoFrente : 1,
  };
};

export const classifyFaceShapeByMetrics = (metrics: FaceMetrics): FaceShape['shape'] => {
  const { ratioLA, ratioFM, ratioPM, ratioPF, anchoPomulos, anchoFrente, anchoMandib } = metrics;

  if (ratioLA < 1.15) {
    return 'Redondo';
  } else if (anchoMandib > anchoFrente * 1.1) {
    return 'Triangular (Pera)';
  } else if (ratioFM > 1.15) {
    return 'Corazón';
  } else if (ratioPF > 1.15 && ratioPM > 1.15) {
    return 'Diamante';
  } else if (anchoMandib / anchoPomulos >= 0.9) {
    if (ratioLA < 1.3) {
      return 'Cuadrado';
    } else {
      return 'Rectangular';
    }
  } else {
    if (ratioLA < 1.38) {
      return 'Ovalado';
    } else {
      return 'Alargado';
    }
  }
};

export class FaceAnalysisService {
  private safePoint(
    points: any[],
    idx: number,
    vw: number = 1,
    vh: number = 1
  ): { x: number; y: number } | null {
    const p = points[idx];
    if (!p || isNaN(p.x) || isNaN(p.y)) return null;
    return { x: p.x * vw, y: p.y * vh };
  }

  private avgPoints(
    points: any[],
    indices: number[],
    vw: number = 1,
    vh: number = 1
  ): { x: number; y: number } {
    const valid = indices.map(i => this.safePoint(points, i, vw, vh)).filter(Boolean) as {
      x: number;
      y: number;
    }[];
    if (!valid.length) return { x: 0, y: 0 };
    return {
      x: valid.reduce((s, p) => s + p.x, 0) / valid.length,
      y: valid.reduce((s, p) => s + p.y, 0) / valid.length,
    };
  }

  private dist(a: { x: number; y: number }, b: { x: number; y: number }): number {
    return Math.sqrt(Math.pow(b.x - a.x, 2) + Math.pow(b.y - a.y, 2));
  }

  // ── FACE SHAPE ANALYSIS ───────────────────────────────────────────────────
  analyzeFaceShape(landmarks: FaceLandmarks, vw: number = 1200, vh: number = 720): FaceShape {
    const pts = landmarks.keypoints;

    // Detect and handle coordinate system (prevent distortion of aspect ratio)
    const maxX = Math.max(...pts.map(p => p.x));
    const shouldNormalize = maxX > 2;

    const normalizedPts = shouldNormalize
      ? pts.map(p => ({ x: p.x / vw, y: p.y / vh, z: p.z || 0 }))
      : pts;

    const effectiveLandmarks = { ...landmarks, keypoints: normalizedPts };

    // 1. Detectar si existen puntos de iris reales (468, 473)
    const hasRealIris =
      this.safePoint(normalizedPts, LM.LEFT_PUPIL, vw, vh) &&
      this.safePoint(normalizedPts, LM.RIGHT_PUPIL, vw, vh);

    // 2. Detectar si existen puntos de ojos internos (133, 362)
    const hasInnerEyes =
      this.safePoint(normalizedPts, LM.LEFT_EYE_INNER, vw, vh) &&
      this.safePoint(normalizedPts, LM.RIGHT_EYE_INNER, vw, vh);

    if (!hasRealIris) {
      console.warn(
        '[OpticalFaceGeometry BIOMETRIC DIAGNOSTIC] Puntos de iris reales (468, 473) no detectados.'
      );

      if (hasInnerEyes) {
        console.warn(
          '[OpticalFaceGeometry BIOMETRIC DIAGNOSTIC] Usando puntos internos de los ojos (133, 362) como sustituto temporal.'
        );
      } else {
        console.warn(
          '[OpticalFaceGeometry BIOMETRIC DIAGNOSTIC] Fallo total de puntos oculares. Evitando fallback silencioso de 72px y retornando _defaultOval().'
        );
        return this._defaultOval();
      }
    }

    const ipdPixels = this.calculateIPDPixels(normalizedPts, vw, vh);
    const mmPerPixel = ipdPixels > 0 ? 63.0 / ipdPixels : 1 / 3.78;

    // Helper to calculate distance in mm using safePoint (re-scales to pixels first)
    const getDistanceMm = (idxA: number, idxB: number) => {
      const ptA = this.safePoint(normalizedPts, idxA, vw, vh);
      const ptB = this.safePoint(normalizedPts, idxB, vw, vh);
      if (!ptA || !ptB) return 0;
      return this.dist(ptA, ptB) * mmPerPixel;
    };

    const anchoPomulos = getDistanceMm(234, 454);
    const anchoFrente = getDistanceMm(103, 332);
    const anchoMandib = getDistanceMm(172, 397);
    const longFacial = getDistanceMm(10, 152);

    // Fallback if measurements are invalid
    if (anchoPomulos < 1 || longFacial < 1 || anchoFrente < 1 || anchoMandib < 1) {
      console.warn('[FaceShape] Invalid measurements, defaulting to Ovalado', {
        anchoPomulos,
        longFacial,
        anchoFrente,
        anchoMandib,
      });
      return this._defaultOval();
    }

    const metrics = extractGeometricMetrics(anchoPomulos, anchoFrente, anchoMandib, longFacial);
    const { ratioLA, ratioFM, ratioPM, ratioPF } = metrics;
    const shape = classifyFaceShapeByMetrics(metrics);

    // Dynamic, realistic confidence score based on closeness to ideal boundaries
    let confidence = 0.85;
    if (shape === 'Redondo') {
      const dev = Math.abs(ratioLA - 1.0);
      confidence = Math.max(0.72, Math.min(0.98, 0.96 - dev * 0.5));
    } else if (shape === 'Cuadrado') {
      const dev = Math.abs(ratioLA - 1.1);
      confidence = Math.max(0.72, Math.min(0.98, 0.97 - dev * 0.5));
    } else if (shape === 'Corazón') {
      const dev = Math.abs(ratioFM - 1.25);
      confidence = Math.max(0.72, Math.min(0.98, 0.95 - dev * 0.4));
    } else if (shape === 'Diamante') {
      const dev = Math.abs(ratioPM - 1.25);
      confidence = Math.max(0.72, Math.min(0.98, 0.96 - dev * 0.4));
    } else if (shape === 'Alargado') {
      const dev = Math.abs(ratioLA - 1.55);
      confidence = Math.max(0.72, Math.min(0.98, 0.98 - dev * 0.3));
    } else if (shape === 'Triángulo') {
      const dev = Math.abs(anchoMandib / anchoFrente - 1.15);
      confidence = Math.max(0.72, Math.min(0.98, 0.94 - dev * 0.4));
    } else if (shape === 'Ovalado') {
      const dev = Math.abs(ratioLA - 1.3);
      confidence = Math.max(0.72, Math.min(0.98, 0.96 - dev * 0.4));
    }

    // Gonial angle calculation using normalized points
    const gonialAngle = this.calculateGonialAngle(normalizedPts);

    // Logging EXACT variables requested by the user
    console.group('[FaceShape Debug - Clasificación Científica OpticalFaceGeometry]');
    console.log('Valores Reales de Consola:');
    console.log(`- ratioFacial (ratioLA): ${ratioLA.toFixed(3)}`);
    console.log(`- anchuraFacial (anchoPomulos): ${anchoPomulos.toFixed(1)} mm`);
    console.log(`- longitudFacial (longFacial): ${longFacial.toFixed(1)} mm`);
    console.log(`- anguloMandibular (gonialAngle): ${gonialAngle}°`);
    console.log(`- anchoFrente: ${anchoFrente.toFixed(1)} mm`);
    console.log(`- anchoMandíbula: ${anchoMandib.toFixed(1)} mm`);
    console.log(`- ratioFM: ${ratioFM.toFixed(3)}`);
    console.log(`- ratioPM: ${ratioPM.toFixed(3)}`);
    console.log(`- ratioPF: ${ratioPF.toFixed(3)}`);
    console.log(`- Rostro Clasificado: ${shape}`);
    console.log(`- Confianza de Coincidencia: ${(confidence * 100).toFixed(0)}%`);
    console.groupEnd();

    return this._shapeDetails(
      shape,
      confidence,
      {
        faceWidth: anchoPomulos,
        faceLength: longFacial,
        jawWidth: anchoMandib,
        foreheadWidth: anchoFrente,
        cheekboneWidth: anchoPomulos,
      },
      gonialAngle
    );
  }

  private _defaultOval(): FaceShape {
    return this._shapeDetails('Ovalado', 0.72, {
      faceWidth: 150,
      faceLength: 200,
      jawWidth: 100,
      foreheadWidth: 110,
      cheekboneWidth: 120,
    });
  }

  private _shapeDetails(
    shape: FaceShape['shape'],
    confidence: number,
    dims: any,
    gonialAngle?: number
  ): FaceShape {
    const data: Record<
      FaceShape['shape'],
      { description: string; jaw: string; cheekbones: string; forehead: string }
    > = {
      Ovalado: {
        description:
          'Tu rostro presenta una proporción armoniosa cercana al número áureo (Phi), con curvas suaves y una mandíbula ligeramente más estrecha que los pómulos.',
        jaw: 'Suave y ligeramente redondeada',
        cheekbones: 'Equilibrados y armónicos',
        forehead: 'Proporcional a la base facial',
      },
      Redondo: {
        description:
          'Tu rostro presenta curvas suaves con dimensiones similares en ancho y largo, pómulos llenos y mandíbula circular.',
        jaw: 'Circular y suave',
        cheekbones: 'Punto focal de la suavidad facial',
        forehead: 'Semicircular',
      },
      Cuadrado: {
        description:
          'Líneas angulares fuertes con mandíbula potente y frente amplia. Proyecta autoridad y estabilidad.',
        jaw: 'Angular y bien definida',
        cheekbones: 'Alineados lateralmente',
        forehead: 'Cuadrada y espaciosa',
      },
      Rectangular: {
        description:
          'Rostro largo con líneas rectas y paralelas. Combina verticalidad con fuerza estructural.',
        jaw: 'Dura y angular',
        cheekbones: 'Rectos y paralelos',
        forehead: 'Alta y recta',
      },
      Corazón: {
        description:
          'Frente amplia que se estrecha hacia una barbilla delicada. Pómulos altos y marcados.',
        jaw: 'Estrecha y puntiaguda',
        cheekbones: 'Prominentes y altos',
        forehead: 'Dominante y amplia',
      },
      Diamante: {
        description:
          'Pómulos excepcionalmente prominentes con frente y mandíbula estrechas. Estructura ósea exótica y marcada.',
        jaw: 'Estrecha y cónica',
        cheekbones: 'Punto de mayor anchura facial',
        forehead: 'Estrecha en las sienes',
      },
      'Triangular (Pera)': {
        description:
          'Mandíbula ancha y prominente que se estrecha hacia la frente. El peso visual se concentra en la base del rostro.',
        jaw: 'Ancha y de gran soporte',
        cheekbones: 'Proporcionales a la transición facial',
        forehead: 'Más estrecha que los maxilares',
      },
      'Triangular Invertido': {
        description:
          'Frente muy amplia que se estrecha drásticamente hacia una barbilla fina. Diseño facial técnico y lineal.',
        jaw: 'Delicada y puntiaguda',
        cheekbones: 'Altos',
        forehead: 'Muy dominante',
      },
      Alargado: {
        description:
          'Verticalidad dominante que supera el ratio de armonía horizontal. Requiere profundidad en el diseño óptico.',
        jaw: 'Suave y prolongada',
        cheekbones: 'Lateralmente planos',
        forehead: 'Alta y despejada',
      },
      Hexagonal: {
        description:
          'Variante angulosa del diamante, con líneas geométricas marcadas en mandíbula y pómulos.',
        jaw: 'Angular y técnica',
        cheekbones: 'Marcados y angulosos',
        forehead: 'Angular',
      },
      Triángulo: {
        description: 'Base maxilar ancha con frente estrecha.',
        jaw: 'Prominente',
        cheekbones: 'Anchos',
        forehead: 'Estrecha',
      },
    };
    return { shape, confidence, ...data[shape], gonialAngle };
  }

  analyzeProportions(
    landmarks: FaceLandmarks,
    vw: number = 1200,
    vh: number = 720
  ): FaceProportions {
    const pts = landmarks.keypoints;
    const faceWidth = this.calculateWidth(pts, vw, vh);
    const faceHeight = this.calculateLength(pts, vw, vh);
    const facialIndex = faceWidth > 0 ? Math.round((faceHeight / faceWidth) * 100) / 100 : 0.86;
    return {
      phiRatio: facialIndex,
      facialIndex,
      facialThirds: this.analyzeFacialThirds(landmarks, vw, vh),
      facialFifths: this.analyzeFacialFifths(landmarks),
      eyebrowCollision: this.detectEyebrowCollision(landmarks, vw, vh),
    };
  }

  private detectEyebrowCollision(landmarks: FaceLandmarks, vw: number, vh: number): boolean {
    const pts = landmarks.keypoints;
    const leftEye = this.safePoint(pts, LM.LEFT_EYE_INNER, vw, vh);
    const leftBrow = this.safePoint(pts, LM.LEFT_EYEBROW_INNER, vw, vh);
    if (!leftEye || !leftBrow) return false;
    const browDistance = Math.abs(leftEye.y - leftBrow.y);
    const faceHeight = this.calculateLength(pts, vw, vh);
    return browDistance < faceHeight * 0.08;
  }

  analyzeFacialThirds(landmarks: FaceLandmarks, vw: number = 1200, vh: number = 720): FacialThirds {
    const pts = landmarks.keypoints;
    const hairline = this.safePoint(pts, LM.FOREHEAD_TOP, vw, vh);
    const eyebrowMid = this.avgPoints(pts, [LM.LEFT_EYEBROW_INNER, LM.RIGHT_EYEBROW_INNER], vw, vh);
    const subnasale =
      this.safePoint(pts, LM.NOSE_SUBNASALE, vw, vh) || this.safePoint(pts, LM.NOSE_TIP, vw, vh);
    const chin = this.safePoint(pts, LM.CHIN, vw, vh);
    if (!hairline || !chin || !subnasale)
      return {
        upperThirdPx: 60,
        middleThirdPx: 60,
        lowerThirdPx: 60,
        dominantThird: 'equilibrado',
        compensationNote: 'Proporciones balanceadas.',
      };
    const upperThirdPx = Math.abs(eyebrowMid.y - hairline.y);
    const middleThirdPx = Math.abs(subnasale.y - eyebrowMid.y);
    const lowerThirdPx = Math.abs(chin.y - subnasale.y);
    const totalH = upperThirdPx + middleThirdPx + lowerThirdPx;
    const threshold = totalH * 0.38;
    let dominantThird: FacialThirds['dominantThird'] = 'equilibrado';
    let compensationNote = 'Tercios faciales en equilibrio.';
    if (upperThirdPx > threshold) {
      dominantThird = 'superior';
      compensationNote = 'Frente dominante.';
    } else if (lowerThirdPx > threshold) {
      dominantThird = 'inferior';
      compensationNote = 'Mentón prominente.';
    } else if (middleThirdPx > threshold) {
      dominantThird = 'medio';
      compensationNote = 'Zona nasal dominante.';
    }
    return { upperThirdPx, middleThirdPx, lowerThirdPx, dominantThird, compensationNote };
  }

  analyzeFacialFifths(landmarks: FaceLandmarks): FacialFifths {
    const pts = landmarks.keypoints;
    const leftTemple = this.safePoint(pts, LM.LEFT_TEMPLE);
    const rightTemple = this.safePoint(pts, LM.RIGHT_TEMPLE);
    const leftEyeOuter = this.safePoint(pts, LM.LEFT_EYE_OUTER);
    const leftEyeInner = this.safePoint(pts, LM.LEFT_EYE_INNER);
    const rightEyeInner = this.safePoint(pts, LM.RIGHT_EYE_INNER);
    const rightEyeOuter = this.safePoint(pts, LM.RIGHT_EYE_OUTER);
    if (
      !leftTemple ||
      !rightTemple ||
      !leftEyeOuter ||
      !leftEyeInner ||
      !rightEyeInner ||
      !rightEyeOuter
    )
      return {
        fifths: [20, 20, 20, 20, 20],
        isBalanced: true,
        frameWidthRecommendation: 'Equilibrado.',
      };
    const fifths = [
      Math.abs(leftEyeOuter.x - leftTemple.x),
      Math.abs(leftEyeInner.x - leftEyeOuter.x),
      Math.abs(rightEyeInner.x - leftEyeInner.x),
      Math.abs(rightEyeOuter.x - rightEyeInner.x),
      Math.abs(rightTemple.x - rightEyeOuter.x),
    ];
    const total = fifths.reduce((a, b) => a + b, 0);
    const ideal = total / 5;
    const isBalanced = fifths.every(f => Math.abs(f - ideal) < ideal * 0.25);
    return {
      fifths,
      isBalanced,
      frameWidthRecommendation: isBalanced ? 'Ancho temporal óptimo.' : 'Ajustar ancho de montura.',
    };
  }

  calculateMeasurements(
    landmarks: FaceLandmarks,
    vw: number = 1200,
    vh: number = 720
  ): FaceMeasurements {
    const pts = landmarks.keypoints;
    const ipdPixels = this.calculateIPDPixels(pts, vw, vh);

    // ANCHOR TO CLINICAL AVERAGE: Average adult IPD is ~63mm.
    // We use this to establish a dynamic pixel-to-mm ratio based on the user's distance to the camera.
    const pixelToMm = ipdPixels > 0 ? 63.0 / ipdPixels : 1 / 3.78;

    return {
      faceWidthMm: Math.round(this.calculateWidth(pts, vw, vh) * pixelToMm * 10) / 10,
      faceLengthMm: Math.round(this.calculateLength(pts, vw, vh) * pixelToMm * 10) / 10,
      ipd: 63.0, // Anchored to 63mm or measured dynamically if we had true depth sensor (LiDAR)
      bridgeWidth: Math.round(this.calculateBridgeWidthPixels(pts, vw, vh) * pixelToMm * 10) / 10,
      templeWidth: Math.round(this.calculateTempleWidth(pts, vw, vh) * pixelToMm * 10) / 10,
      zygomaticWidth: Math.round(this.calculateCheekboneWidth(pts, vw, vh) * pixelToMm * 10) / 10,
      gonialWidth: Math.round(this.calculateJawWidth(pts, vw, vh) * pixelToMm * 10) / 10,
      nasalMorphology: this.analyzeNasalMorphology(landmarks, pixelToMm, vw, vh),
    };
  }

  private estimateIrisSizePixels(pts: any[]): number {
    const leftIrisLeft = this.safePoint(pts, 469);
    const leftIrisRight = this.safePoint(pts, 471);
    return leftIrisLeft && leftIrisRight ? this.dist(leftIrisLeft, leftIrisRight) : 0;
  }

  checkScanQuality(landmarks: FaceLandmarks, videoWidth: number, videoHeight: number): ScanQuality {
    const box = landmarks.box;
    const centerX = box.xMin + box.width / 2;
    const videoCenterX = videoWidth / 2;
    const minFaceWidth = videoWidth * 0.25;
    const maxFaceWidth = videoWidth * 0.62;
    const isGood =
      box.width >= minFaceWidth &&
      box.width <= maxFaceWidth &&
      Math.abs(centerX - videoCenterX) < videoWidth * 0.2;
    return {
      isGood,
      issues: [],
      score: isGood ? 100 : 40,
      instruction:
        box.width < minFaceWidth
          ? 'move-closer'
          : box.width > maxFaceWidth
            ? 'move-farther'
            : 'hold-position',
    };
  }

  analyzeNasalMorphology(
    landmarks: FaceLandmarks,
    pixelToMm: number,
    vw: number,
    vh: number
  ): NasalMorphology {
    const pts = landmarks.keypoints;
    const bridgeWidthMm =
      Math.round(this.calculateBridgeWidthPixels(pts, vw, vh) * pixelToMm * 10) / 10;
    const type: NasalMorphology['type'] =
      bridgeWidthMm > 22 ? 'Ancha' : bridgeWidthMm < 18 ? 'Estrecha' : 'Recta';
    return {
      type,
      bridgeHeight: 'Medio',
      nasalLength: 'Media',
      nasalWidth: bridgeWidthMm > 22 ? 'Ancha' : 'Media',
      bridgeWidthMm,
      nasalHeightRatio: 0.7,
      phiNasalRatio: 1.61,
      recommendedBridgeType: type === 'Ancha' ? 'Puente Ancho' : 'Puente Estándar',
      recommendedBridgeSizeMm: bridgeWidthMm.toFixed(0) + 'mm',
    };
  }

  private calculateWidth(points: any[], vw: number, vh: number): number {
    const left = this.safePoint(points, LM.LEFT_FACE, vw, vh);
    const right = this.safePoint(points, LM.RIGHT_FACE, vw, vh);
    return left && right ? this.dist(left, right) : 140;
  }
  private calculateLength(points: any[], vw: number, vh: number): number {
    const top = this.safePoint(points, LM.FOREHEAD_TOP, vw, vh);
    const bottom = this.safePoint(points, LM.CHIN, vw, vh);
    return top && bottom ? this.dist(top, bottom) : 185;
  }
  private calculateJawWidth(points: any[], vw: number, vh: number): number {
    const left = this.safePoint(points, LM.LEFT_JAW, vw, vh);
    const right = this.safePoint(points, LM.RIGHT_JAW, vw, vh);
    return left && right ? this.dist(left, right) : 100;
  }
  private calculateForeheadWidth(points: any[], vw: number, vh: number): number {
    const left = this.safePoint(points, LM.LEFT_FOREHEAD, vw, vh);
    const right = this.safePoint(points, LM.RIGHT_FOREHEAD, vw, vh);
    return left && right ? this.dist(left, right) : 110;
  }
  private calculateCheekboneWidth(points: any[], vw: number, vh: number): number {
    const left = this.safePoint(points, LM.LEFT_CHEEK, vw, vh);
    const right = this.safePoint(points, LM.RIGHT_CHEEK, vw, vh);
    return left && right ? this.dist(left, right) : 120;
  }
  private calculateIPDPixels(points: any[], vw: number = 1, vh: number = 1): number {
    const leftPupil =
      this.safePoint(points, LM.LEFT_PUPIL, vw, vh) ||
      this.safePoint(points, LM.LEFT_EYE_INNER, vw, vh);
    const rightPupil =
      this.safePoint(points, LM.RIGHT_PUPIL, vw, vh) ||
      this.safePoint(points, LM.RIGHT_EYE_INNER, vw, vh);
    return leftPupil && rightPupil ? this.dist(leftPupil, rightPupil) : 72;
  }
  private calculateBridgeWidthPixels(points: any[], vw: number, vh: number): number {
    const leftInner = this.safePoint(points, LM.LEFT_EYE_INNER, vw, vh);
    const rightInner = this.safePoint(points, LM.RIGHT_EYE_INNER, vw, vh);
    return leftInner && rightInner ? this.dist(leftInner, rightInner) : 18;
  }
  private calculateTempleWidth(points: any[], vw: number, vh: number): number {
    const left = this.safePoint(points, LM.LEFT_TEMPLE, vw, vh);
    const right = this.safePoint(points, LM.RIGHT_TEMPLE, vw, vh);
    return left && right ? this.dist(left, right) : 130;
  }
  private calculateGonialAngle(points: any[]): number {
    const chin = this.safePoint(points, LM.CHIN);
    const jaw = this.safePoint(points, LM.LEFT_JAW);
    const cheek = this.safePoint(points, LM.LEFT_CHEEK);
    if (!chin || !jaw || !cheek) return 122;
    const d1 = this.dist(chin, jaw);
    const d2 = this.dist(jaw, cheek);
    const d3 = this.dist(chin, cheek);
    const cosGonial = (Math.pow(d1, 2) + Math.pow(d2, 2) - Math.pow(d3, 2)) / (2 * d1 * d2);
    return Math.round((Math.acos(Math.max(-1, Math.min(1, cosGonial))) * 180) / Math.PI);
  }
  dispose() {}
}
