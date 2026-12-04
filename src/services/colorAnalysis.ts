import { FaceLandmarks, ColorAnalysis } from '../types/biometric';
import type { ContrastLevel, ColorSubSeason, ExtendedColorAnalysis } from '../types/biometric';

// ═══════════════════════════════════════════════════════════════════════════════
// OpticalFaceGeometry Colorimetry Engine v2.0
// Based on: Guía Maestra de Colorimetría Óptica para Armazones y Piel (Doc 3)
// ═══════════════════════════════════════════════════════════════════════════════

// ── Pure Functions (exported for testing) ────────────────────────────────────

export const classifySkinTone = (rgb: { r: number; g: number; b: number }): string => {
  const brightness = (rgb.r + rgb.g + rgb.b) / 3;

  if (brightness > 200) return 'Piel muy clara';
  if (brightness > 170) return 'Piel clara';
  if (brightness > 140) return 'Piel media clara';
  if (brightness > 110) return 'Piel media con matices cálidas y ligeramente oliva';
  if (brightness > 80) return 'Piel media oscura';
  if (brightness > 50) return 'Piel oscura';
  return 'Piel muy oscura';
};

export const classifyUndertone = (rgb: {
  r: number;
  g: number;
  b: number;
}): 'Cálido' | 'Frío' | 'Neutro' => {
  const { r, g, b } = rgb;
  const rg = r - g;
  const rb = r - b;
  const gb = g - b;

  // Doc 3 §1: Subtono Cálido
  if (rg > 6 && rb > 6) return 'Cálido';

  // Doc 3 §1: Subtono Frío
  if (rb < -6 || (b > r + 8 && b > g + 8)) return 'Frío';

  // Doc 3 §1: Subtono Oliva/Neutro
  if (Math.abs(rg) <= 6 && Math.abs(gb) <= 6) return 'Neutro';

  return 'Neutro';
};

// ── Eye Color Classification ─────────────────────────────────────────────────

export const classifyEyeColor = (rgb: { r: number; g: number; b: number }): string => {
  const { r, g, b } = rgb;

  if (r < 80 && g < 80 && b < 80) return 'Marrón oscuro';
  if (r > g && r > b && r - g < 30) return 'Marrón';
  if (g > r && g > b) return 'Verde';
  if (b > r && b > g) return 'Azul';
  if (Math.abs(r - g) < 20 && r > b) return 'Avellana';
  // Detect grey eyes
  if (Math.abs(r - g) < 15 && Math.abs(g - b) < 15 && r > 100) return 'Gris';

  return 'Marrón';
};

// ── Hair Color Classification ────────────────────────────────────────────────

export const classifyHairColor = (rgb: { r: number; g: number; b: number }): string => {
  const brightness = (rgb.r + rgb.g + rgb.b) / 3;
  const rg = rgb.r - rgb.g;

  // Detect reddish/copper tones for spring/autumn impact (Doc 3 §4)
  if (rg > 25 && brightness > 60 && brightness < 140) return 'Cobrizo / Pelirrojo';

  if (brightness < 30) return 'Negro azabache';
  if (brightness < 60) return 'Castaño oscuro';
  if (brightness < 90) return 'Castaño';
  if (brightness < 120) return 'Castaño claro';
  if (brightness < 150) return 'Rubio oscuro';
  if (brightness < 180) return 'Rubio';
  if (brightness < 210) return 'Rubio claro';
  return 'Rubio platino';
};

// ═══════════════════════════════════════════════════════════════════════════════
// CONTRAST LEVEL (Doc 3, Section 2)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Calculates the personal contrast level between skin, eyes, and hair.
 * Doc 3 §2: Determines the visual "weight" a frame must have.
 * - Alto: tez muy blanca + cabello negro azabache + ojos brillantes
 * - Bajo: poca diferencia tonal entre los tres
 */
export const calculateContrastLevel = (
  skinRgb: { r: number; g: number; b: number },
  eyeColor: string,
  hairColor: string
): ContrastLevel => {
  const skinBrightness = (skinRgb.r + skinRgb.g + skinRgb.b) / 3;

  // Assign luminosity values per feature
  const hairLuminosity = getHairLuminosity(hairColor);
  const eyeLuminosity = getEyeLuminosity(eyeColor);

  // Calculate total contrast delta
  const skinHairDelta = Math.abs(skinBrightness - hairLuminosity);
  const skinEyeDelta = Math.abs(skinBrightness - eyeLuminosity);
  const totalContrast = skinHairDelta * 0.6 + skinEyeDelta * 0.4;

  // Doc 3 §2: Alto Contraste → acetato grueso soportable
  if (totalContrast > 80) return 'Alto';
  // Doc 3 §2: Bajo Contraste → metales finos, translúcidos
  if (totalContrast < 40) return 'Bajo';
  return 'Medio';
};

function getHairLuminosity(hairColor: string): number {
  const map: Record<string, number> = {
    'Negro azabache': 20,
    'Castaño oscuro': 50,
    Castaño: 80,
    'Castaño claro': 110,
    'Cobrizo / Pelirrojo': 100,
    'Rubio oscuro': 140,
    Rubio: 170,
    'Rubio claro': 200,
    'Rubio platino': 230,
  };
  return map[hairColor] ?? 100;
}

function getEyeLuminosity(eyeColor: string): number {
  const map: Record<string, number> = {
    'Marrón oscuro': 30,
    Marrón: 60,
    Avellana: 90,
    Verde: 120,
    Gris: 160,
    Azul: 180,
  };
  return map[eyeColor] ?? 80;
}

// ═══════════════════════════════════════════════════════════════════════════════
// 12 SUB-SEASON CLASSIFICATION (Doc 3, Section 3)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Doc 3 §3 — Teoría Estacional del Color (12 estaciones):
 * Cruza undertone + brightness + contrast + hair/eye data for precision.
 */
export const determineColorSubSeason = (
  skinRgb: { r: number; g: number; b: number },
  eyeColor: string,
  hairColor: string,
  contrastLevel: ContrastLevel
): ColorSubSeason => {
  const undertone = classifyUndertone(skinRgb);
  const brightness = (skinRgb.r + skinRgb.g + skinRgb.b) / 3;

  // ── PRIMAVERA (Cálida, Clara, Brillante) ─────────────────────────────
  if (undertone === 'Cálido' && brightness >= 140) {
    if (contrastLevel === 'Alto') return 'Primavera Brillante'; // Clear Spring
    if (brightness > 185 || hairColor.includes('claro')) return 'Primavera Clara'; // Light Spring
    return 'Primavera Cálida'; // Warm Spring
  }

  // ── VERANO (Fría, Clara, Suave) ──────────────────────────────────────
  if (undertone === 'Frío' && brightness >= 140) {
    if (contrastLevel === 'Bajo' || hairColor.includes('ceniza')) return 'Verano Suave'; // Soft Summer
    if (brightness > 185) return 'Verano Claro'; // Light Summer
    return 'Verano Frío'; // Cool Summer
  }

  // ── OTOÑO (Cálida, Profunda, Suave) ──────────────────────────────────
  if (undertone === 'Cálido' && brightness < 140) {
    if (brightness < 90 || hairColor.includes('Negro')) return 'Otoño Profundo'; // Deep Autumn
    if (contrastLevel === 'Bajo') return 'Otoño Suave'; // Soft Autumn
    return 'Otoño Cálido'; // Warm Autumn
  }

  // ── INVIERNO (Fría, Profunda, Brillante) ─────────────────────────────
  if (undertone === 'Frío' && brightness < 140) {
    if (contrastLevel === 'Alto' && brightness > 80) return 'Invierno Brillante'; // Clear Winter
    if (brightness < 80 || hairColor.includes('Negro')) return 'Invierno Profundo'; // Deep Winter
    return 'Invierno Frío'; // Cool Winter
  }

  // ── NEUTRO/OLIVA Refinement ──────────────────────────────────────────
  if (undertone === 'Neutro') {
    if (brightness < 110) return 'Otoño Profundo';
    if (brightness > 170) return 'Verano Claro';
    return contrastLevel === 'Alto' ? 'Invierno Brillante' : 'Verano Suave';
  }

  return brightness >= 140 ? 'Primavera Cálida' : 'Otoño Suave';
};

/**
 * Backward-compatible season derivation from sub-season.
 */
export const determineColorSeason = (rgb: {
  r: number;
  g: number;
  b: number;
}): 'Primavera' | 'Verano' | 'Otoño' | 'Invierno' => {
  const { r, g, b } = rgb;
  const brightness = (r + g + b) / 3;

  // Determinar temperatura
  let temp: 'Cálido' | 'Frío' | 'Neutro' = 'Neutro';
  if (r > b + 15) temp = 'Cálido';
  else if (b > r + 15) temp = 'Frío';

  // Matriz de Decisión según Instrucciones:
  // CÁLIDO + CLARO (>160) -> Primavera
  // CÁLIDO + OSCURO (<=160) -> Otoño
  // FRÍO + CLARO (>140) -> Verano
  // FRÍO + OSCURO (<=140) -> Invierno

  if (temp === 'Cálido') {
    return brightness > 160 ? 'Primavera' : 'Otoño';
  } else if (temp === 'Frío') {
    return brightness > 140 ? 'Verano' : 'Invierno';
  } else {
    // Caso Neutro: usar luminosidad para decidir
    return brightness > 150 ? 'Verano' : 'Otoño';
  }
};

// ═══════════════════════════════════════════════════════════════════════════════
// EYE & HAIR IMPACT COLORS (Doc 3, Section 4)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Doc 3 §4 — Impacto Ocular: Resonancia y Complementariedad cromática.
 * Returns frame colors that enhance the iris color.
 */
export const getEyeImpactColors = (eyeColor: string): string[] => {
  const map: Record<string, string[]> = {
    // Doc 3 §4: Ojos azules → resonancia azul, complementariedad con tonos cálidos
    Azul: ['Azul cielo', 'Azul marino', 'Burdeos (resalta por contraste)', 'Púrpura'],
    // Doc 3 §4: Ojos verdes → complementariedad con burdeos/púrpura = espectacular
    Verde: ['Verde bosque', 'Burdeos', 'Púrpura (contraste espectacular)', 'Dorado'],
    // Doc 3 §4: Ojos pardos → verdes, naranjas, dorados
    Avellana: ['Verde oliva', 'Naranja', 'Dorado', 'Ámbar'],
    Marrón: ['Verde bosque', 'Naranja quemado', 'Dorado', 'Carey'],
    'Marrón oscuro': ['Negro', 'Azul intenso', 'Rojo rubí', 'Dorado'],
    Gris: ['Azul marino', 'Plata', 'Lavanda', 'Ciruela'],
  };
  return map[eyeColor] ?? ['Negro', 'Carey', 'Azul marino'];
};

/**
 * Doc 3 §4 — Impacto Capilar: Colores de montura que armonizan con el cabello.
 */
export const getHairImpactColors = (hairColor: string): string[] => {
  // Doc 3 §4:
  if (hairColor.includes('Pelirrojo') || hairColor.includes('Cobrizo')) {
    // Destacan con rojizas, marrones, verdes, doradas. Evitar cenizas.
    return ['Rojizo', 'Marrón', 'Verde', 'Dorado'];
  }
  if (hairColor.includes('Rubio')) {
    if (hairColor.includes('claro') || hairColor.includes('platino')) {
      // Rubios fríos: pasteles, gris, rosado, lila
      return ['Pastel rosado', 'Gris', 'Lila', 'Nude'];
    }
    // Rubios cálidos: ámbar, durazno, verde oscuro
    return ['Ámbar', 'Durazno', 'Verde oscuro', 'Dorado'];
  }
  if (hairColor.includes('Negro')) {
    // Cabellos negros: azul, verde oscuro, saturados brillantes, negro
    return ['Azul', 'Verde oscuro', 'Rojo', 'Morado', 'Negro'];
  }
  // Castaños: versatilidad general
  return ['Carey', 'Verde bosque', 'Azul marino', 'Borgoña'];
};

export class ColorAnalysisService {
  // ── Helper: safely get a landmark ─────────────────────────────────────────
  private safePoint(points: any[], idx: number): { x: number; y: number } | null {
    const p = points[idx];
    if (!p || isNaN(p.x) || isNaN(p.y) || p.x < 0 || p.y < 0) return null;
    return { x: p.x, y: p.y };
  }

  // ── Sample a region from the video frame ───────────────────────────────────
  private sampleRegion(
    source: HTMLVideoElement | HTMLCanvasElement,
    cx: number,
    cy: number,
    size: number,
    videoWidth: number,
    videoHeight: number
  ): ImageData | null {
    try {
      const x = Math.max(0, Math.min(cx - size / 2, videoWidth - size));
      const y = Math.max(0, Math.min(cy - size / 2, videoHeight - size));
      const offscreen = document.createElement('canvas');
      offscreen.width = size;
      offscreen.height = size;
      const offCtx = offscreen.getContext('2d', { willReadFrequently: true });
      if (!offCtx) return null;
      offCtx.drawImage(source, x, y, size, size, 0, 0, size, size);
      return offCtx.getImageData(0, 0, size, size);
    } catch {
      return null;
    }
  }

  // ── Main skin tone analysis: sample BOTH cheeks + forehead ────────────────
  async analyzeSkinTone(
    source: HTMLVideoElement | HTMLCanvasElement,
    landmarks: FaceLandmarks
  ): Promise<ExtendedColorAnalysis> {
    console.warn('[OpticalFaceGeometry COLOR DIAGNOSTIC] landmark analysis started', {
      sourceType: source instanceof HTMLCanvasElement ? 'HTMLCanvasElement' : 'HTMLVideoElement',
      width: source instanceof HTMLCanvasElement ? source.width : source.videoWidth,
      height: source instanceof HTMLCanvasElement ? source.height : source.videoHeight,
      landmarkCount: landmarks?.keypoints?.length ?? 0,
    });
    try {
      const pts = landmarks.keypoints;
      const vw = source instanceof HTMLCanvasElement ? source.width : source.videoWidth;
      const vh = source instanceof HTMLCanvasElement ? source.height : source.videoHeight;

      // Sample 5 skin regions for maximum variance capture
      const leftCheek = this.safePoint(pts, 205);
      const rightCheek = this.safePoint(pts, 425);
      const foreheadPt = this.safePoint(pts, 10);
      const chinPt = this.safePoint(pts, 152);
      const nosePt = this.safePoint(pts, 4);

      const sampledRegions: ImageData[] = [];

      if (leftCheek) {
        const d = this.sampleRegion(source, leftCheek.x, leftCheek.y, 30, vw, vh);
        if (d) sampledRegions.push(d);
      }
      if (rightCheek) {
        const d = this.sampleRegion(source, rightCheek.x, rightCheek.y, 30, vw, vh);
        if (d) sampledRegions.push(d);
      }
      if (foreheadPt) {
        const d = this.sampleRegion(source, foreheadPt.x, foreheadPt.y + 15, 30, vw, vh);
        if (d) sampledRegions.push(d);
      }
      if (chinPt) {
        const d = this.sampleRegion(source, chinPt.x, chinPt.y - 15, 30, vw, vh);
        if (d) sampledRegions.push(d);
      }
      if (nosePt) {
        const d = this.sampleRegion(source, nosePt.x, nosePt.y, 15, vw, vh);
        if (d) sampledRegions.push(d);
      }

      // Merge region samples
      const avgColor =
        sampledRegions.length > 0
          ? this.mergeRegionColors(sampledRegions)
          : { r: 150, g: 120, b: 100 };

      const eyeColor = await this.analyzeEyeColor(source, landmarks);
      const hairColor = await this.analyzeHairColor(source, landmarks);
      const contrastLevel = calculateContrastLevel(avgColor, eyeColor, hairColor);
      const subSeason = determineColorSubSeason(avgColor, eyeColor, hairColor, contrastLevel);
      const season = determineColorSeason(avgColor);
      const undertone = classifyUndertone(avgColor);

      console.warn('[OpticalFaceGeometry COLOR DIAGNOSTIC] landmark analysis success', {
        rgb: avgColor,
        season,
        undertone,
        subSeason,
        contrastLevel,
        eyeColor,
        hairColor,
        sampledRegionsCount: sampledRegions.length,
      });

      return {
        skinTone: classifySkinTone(avgColor),
        undertone,
        eyeColor,
        hairColor,
        season,
        rgb: avgColor,
        contrastLevel,
        subSeason,
        eyeImpactColors: getEyeImpactColors(eyeColor),
        hairImpactColors: getHairImpactColors(hairColor),
        source: 'landmarks',
      } as ExtendedColorAnalysis;
    } catch (e) {
      console.warn('[OpticalFaceGeometry COLOR DIAGNOSTIC] landmark analysis failed', e);
      throw e; // re-lanza: BiometricResults.tsx decide el fallback
    }
  }

  // ── Merge multiple region samples, excluding outlier pixels ───────────────
  private mergeRegionColors(regions: ImageData[]): { r: number; g: number; b: number } {
    let totalR = 0,
      totalG = 0,
      totalB = 0,
      count = 0;

    for (const imageData of regions) {
      const data = imageData.data;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i],
          g = data[i + 1],
          b = data[i + 2];
        const brightness = (r + g + b) / 3;
        // Skip too-dark (shadow) and too-bright (specular highlight) pixels
        if (brightness < 40 || brightness > 230) continue;
        totalR += r;
        totalG += g;
        totalB += b;
        count++;
      }
    }

    if (count === 0) return { r: 150, g: 120, b: 100 };
    return {
      r: Math.round(totalR / count),
      g: Math.round(totalG / count),
      b: Math.round(totalB / count),
    };
  }

  // Calcular color promedio (with outlier exclusion)
  private getAverageColor(imageData: ImageData): { r: number; g: number; b: number } {
    const data = imageData.data;
    let r = 0,
      g = 0,
      b = 0,
      count = 0;
    for (let i = 0; i < data.length; i += 4) {
      const brightness = (data[i] + data[i + 1] + data[i + 2]) / 3;
      if (brightness < 40 || brightness > 230) continue;
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
      count++;
    }
    if (count === 0) return { r: 150, g: 120, b: 100 };
    return { r: Math.round(r / count), g: Math.round(g / count), b: Math.round(b / count) };
  }

  // Analizar color de ojos
  private async analyzeEyeColor(
    source: HTMLVideoElement | HTMLCanvasElement,
    landmarks: FaceLandmarks
  ): Promise<string> {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d')!;

    // Extraer región del iris (ojo derecho)
    const sw = source instanceof HTMLCanvasElement ? source.width : source.videoWidth;
    const sh = source instanceof HTMLCanvasElement ? source.height : source.videoHeight;
    const eyeRegion = this.getEyeRegion(landmarks, sw, sh);

    canvas.width = eyeRegion.width;
    canvas.height = eyeRegion.height;

    ctx.drawImage(
      source,
      eyeRegion.x,
      eyeRegion.y,
      eyeRegion.width,
      eyeRegion.height,
      0,
      0,
      eyeRegion.width,
      eyeRegion.height
    );

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const avgColor = this.getAverageColor(imageData);

    return classifyEyeColor(avgColor);
  }

  // Obtener región del ojo (con fallback a esquinas del ojo)
  private getEyeRegion(
    landmarks: FaceLandmarks,
    videoWidth: number,
    videoHeight: number
  ): { x: number; y: number; width: number; height: number } {
    const points = landmarks.keypoints;
    // Prefer iris landmark 473, fall back to eye corner 362
    const irisPoint = this.safePoint(points, 473) ||
      this.safePoint(points, 362) || { x: videoWidth / 2, y: videoHeight / 2 };
    const regionSize = 18;
    const x = Math.max(0, Math.min(irisPoint.x - regionSize / 2, videoWidth - regionSize));
    const y = Math.max(0, Math.min(irisPoint.y - regionSize / 2, videoHeight - regionSize));
    return { x, y, width: regionSize, height: regionSize };
  }

  // Analizar color de cabello
  private async analyzeHairColor(
    source: HTMLVideoElement | HTMLCanvasElement,
    landmarks: FaceLandmarks
  ): Promise<string> {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d')!;

    // Extraer región del cabello (parte superior de la frente)
    const sw = source instanceof HTMLCanvasElement ? source.width : source.videoWidth;
    const sh = source instanceof HTMLCanvasElement ? source.height : source.videoHeight;
    const hairRegion = this.getHairRegion(landmarks, sw, sh);

    canvas.width = hairRegion.width;
    canvas.height = hairRegion.height;

    ctx.drawImage(
      source,
      hairRegion.x,
      hairRegion.y,
      hairRegion.width,
      hairRegion.height,
      0,
      0,
      hairRegion.width,
      hairRegion.height
    );

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const avgColor = this.getAverageColor(imageData);

    return classifyHairColor(avgColor);
  }

  // Obtener región del cabello
  private getHairRegion(
    landmarks: FaceLandmarks,
    videoWidth: number,
    videoHeight: number
  ): { x: number; y: number; width: number; height: number } {
    const points = landmarks.keypoints;

    // Punto superior de la frente
    const foreheadTop = points[10];

    const regionSize = 30; // Reducido de 50 a 30 para velocidad
    const x = Math.max(0, foreheadTop.x - regionSize / 2);
    const y = Math.max(0, foreheadTop.y - regionSize - 20); // 20px arriba de la frente

    return {
      x: Math.min(x, videoWidth - regionSize),
      y: Math.max(0, y),
      width: regionSize,
      height: regionSize,
    };
  }
}
