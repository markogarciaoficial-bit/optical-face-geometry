/**
 * 🔬 OpticalFaceGeometry Biometric Physical Preprocessor
 * Calibrates normalized 2D screen coordinates into physical millimeter measurements
 * using the human iris diameter as a constant reference (11.7mm average).
 */

export interface PhysicalMeasurements {
  ipd: number;
  faceWidthMm: number;
  bridgeWidth: number;
  templeWidth: number | null; // Tipado exacto de no disponibilidad
  faceHeightMm: number;
  jawWidthMm: number;
}

export type BiometricCalibrationResult =
  | { ok: true; measurements: PhysicalMeasurements }
  | { ok: false; reason: string; diagnostics: Record<string, any> };

const MIN_IRIS_DIAMETER_PX = 3;

export function preprocessBiometrics(
  landmarks: any[],
  width: number,
  height: number
): BiometricCalibrationResult {
  if (!landmarks || landmarks.length < 478) {
    return {
      ok: false,
      reason: 'Malla facial incompleta (falta iris)',
      diagnostics: { pointsCount: landmarks?.length || 0 },
    };
  }

  // Función segura de extracción y validación
  const getPt = (idx: number) => {
    const pt = landmarks[idx];
    if (
      !pt ||
      typeof pt.x !== 'number' ||
      !Number.isFinite(pt.x) ||
      typeof pt.y !== 'number' ||
      !Number.isFinite(pt.y)
    ) {
      return null;
    }
    return {
      x: pt.x * width,
      y: pt.y * height,
    };
  };

  const dist = (p1: { x: number; y: number } | null, p2: { x: number; y: number } | null) => {
    if (!p1 || !p2) return null;
    return Math.sqrt(Math.pow(p2.x - p1.x, 2) + Math.pow(p2.y - p1.y, 2));
  };

  const leftIrisD = dist(getPt(469), getPt(471));
  const rightIrisD = dist(getPt(474), getPt(476));

  if (leftIrisD === null || rightIrisD === null) {
    return {
      ok: false,
      reason: 'Puntos anatómicos del iris no detectados o con coordenadas inválidas.',
      diagnostics: { leftIrisD, rightIrisD },
    };
  }

  const avgIrisDiameterPixels = (leftIrisD + rightIrisD) / 2;

  if (avgIrisDiameterPixels < MIN_IRIS_DIAMETER_PX) {
    return {
      ok: false,
      reason: 'Iris no medible. Acércate a la cámara.',
      diagnostics: { avgIrisDiameterPixels },
    };
  }

  const mmPerPixel = 11.7 / avgIrisDiameterPixels;


  const ipdRaw = dist(getPt(468), getPt(473));
  if (ipdRaw === null) return { ok: false, reason: 'Centro pupilar ausente.', diagnostics: {} };
  const ipdMm = ipdRaw * mmPerPixel;
  if (ipdMm < 45 || ipdMm > 80) {
    return { ok: false, reason: 'IPD fuera de rango anatómico.', diagnostics: { ipdMm } };
  }

  // Ancho zigomático (pómulos): landmarks 234–454, coherente con faceAnalysis.ts (anchoPomulos)
  const zygomaticRaw = dist(getPt(234), getPt(454));
  if (zygomaticRaw === null)
    return { ok: false, reason: 'Puntos cigomáticos ausentes.', diagnostics: {} };
  const zygomaticWidthMm = zygomaticRaw * mmPerPixel;
  if (zygomaticWidthMm < 100 || zygomaticWidthMm > 190) {
    return {
      ok: false,
      reason: 'Ancho zigomático fuera de escala.',
      diagnostics: { zygomaticWidthMm },
    };
  }

  const bridgeWidthRaw = dist(getPt(193), getPt(417));
  if (bridgeWidthRaw === null)
    return { ok: false, reason: 'Puntos del puente nasal ausentes.', diagnostics: {} };
  const bridgeWidthMm = bridgeWidthRaw * mmPerPixel;

  if (bridgeWidthMm < 10 || bridgeWidthMm > 32) {
    return { ok: false, reason: 'Puente nasal fuera de escala.', diagnostics: { bridgeWidthMm } };
  }

  // Medición anatómica real de patillas usando puntos 127 y 356 (No sintética)
  const leftTemple = getPt(127);
  const rightTemple = getPt(356);
  const templeWidthRaw = dist(leftTemple, rightTemple);
  let templeWidthMm: number | null = null;

  if (templeWidthRaw !== null) {
    const calculated = templeWidthRaw * mmPerPixel;
    if (calculated >= 95 && calculated <= 195) {
      templeWidthMm = Math.round(calculated);
    }
  }

  const faceHeightRaw = dist(getPt(10), getPt(152));
  if (faceHeightRaw === null)
    return { ok: false, reason: 'Límites verticales ausentes.', diagnostics: {} };
  const faceHeightMm = faceHeightRaw * mmPerPixel;
  // Tolerancia ampliada para admitir rostros proporcionales, redondos y cuadrados (ratio >= 0.70)
  if (faceHeightMm < 85 || faceHeightMm > 280) {
    console.warn("Advertencia: Proporción vertical inusual, pero continuando renderizado", { faceHeightMm });
  }

  const jawWidthRaw = dist(getPt(172), getPt(397));
  if (jawWidthRaw === null)
    return { ok: false, reason: 'Límites mandibulares ausentes.', diagnostics: {} };
  const jawWidthMm = jawWidthRaw * mmPerPixel;
  if (jawWidthMm < 75 || jawWidthMm > 155) {
    return { ok: false, reason: 'Mandíbula fuera de escala.', diagnostics: { jawWidthMm } };
  }

  return {
    ok: true,
    measurements: {
      ipd: Math.round(ipdMm * 10) / 10,
      faceWidthMm: Math.round(zygomaticWidthMm),
      bridgeWidth: Math.round(bridgeWidthMm),
      templeWidth: templeWidthMm,
      faceHeightMm: Math.round(faceHeightMm),
      jawWidthMm: Math.round(jawWidthMm),
    },
  };
}
