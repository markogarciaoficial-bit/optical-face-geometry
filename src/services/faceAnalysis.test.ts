import { describe, it, expect } from 'vitest';
import {
  FaceAnalysisService,
  extractGeometricMetrics,
  classifyFaceShapeByMetrics,
} from './faceAnalysis';
import { normalizeFaceShape } from './faceShapeNormalization';
import type { CanonicalShape } from './faceShapeNormalization';

describe('Face Analysis Service', () => {
  const service = new FaceAnalysisService();

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // Minimal valid 478 landmarks array to test the public API safely
  const createValidLandmarks = () => {
    const landmarks = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
    // Cheekbones
    landmarks[234] = { x: 0.2, y: 0.5, z: 0 };
    landmarks[454] = { x: 0.8, y: 0.5, z: 0 };
    // Jaw
    landmarks[172] = { x: 0.3, y: 0.8, z: 0 };
    landmarks[397] = { x: 0.7, y: 0.8, z: 0 };
    // Forehead
    landmarks[103] = { x: 0.3, y: 0.2, z: 0 };
    landmarks[332] = { x: 0.7, y: 0.2, z: 0 };
    // Length
    landmarks[10] = { x: 0.5, y: 0.1, z: 0 };
    landmarks[152] = { x: 0.5, y: 0.9, z: 0 };
    // Midpoint eyes/nose
    landmarks[132] = { x: 0.4, y: 0.4, z: 0 };
    landmarks[361] = { x: 0.6, y: 0.4, z: 0 };
    landmarks[150] = { x: 0.4, y: 0.5, z: 0 };
    landmarks[379] = { x: 0.6, y: 0.5, z: 0 };
    landmarks[6] = { x: 0.5, y: 0.5, z: 0 };
    return landmarks;
  };

  it('should analyze face shape correctly from landmarks array', () => {
    const landmarks = createValidLandmarks();
    const result = service.analyzeFaceShape({ keypoints: landmarks }, 1200, 720);

    expect(result).toBeDefined();
    expect(result.shape).toBeDefined();
    expect(result.confidence).toBeDefined();
    expect(Number.isFinite(result.confidence)).toBe(true);
    expect(Number.isNaN(result.confidence)).toBe(false);
  });

  it('should analyze proportions correctly from landmarks array', () => {
    const landmarks = createValidLandmarks();
    const result = service.analyzeProportions({ keypoints: landmarks }, 1200, 720);

    expect(result).toBeDefined();
    expect(result.facialIndex).toBeDefined();
    expect(Number.isFinite(result.facialIndex)).toBe(true);
    expect(Number.isNaN(result.facialIndex)).toBe(false);
  });
});

describe('Pure Functions: Metrics and Classification', () => {
  it('should extract geometric metrics accurately', () => {
    const metrics = extractGeometricMetrics(140, 135, 135, 160);
    expect(metrics.anchoPomulos).toBe(140);
    expect(metrics.longFacial).toBe(160);
    expect(metrics.ratioLA).toBeCloseTo(160 / 140);
    expect(metrics.ratioFM).toBeCloseTo(135 / 135);
    expect(metrics.ratioPM).toBeCloseTo(140 / 135);
    expect(metrics.ratioPF).toBeCloseTo(140 / 135);
  });
});

describe('Invariant Tests: Geometric Metrics and Classification', () => {
  it('should produce finite metrics for valid inputs', () => {
    const metrics = extractGeometricMetrics(100, 90, 80, 120);
    Object.values(metrics).forEach(val => {
      expect(Number.isFinite(val)).toBe(true);
    });
  });

  it('should not produce NaN or Infinity for zero-width inputs (fallback to 1 ratio)', () => {
    const metrics = extractGeometricMetrics(0, 0, 0, 0);
    Object.values(metrics).forEach(val => {
      expect(Number.isNaN(val)).toBe(false);
      expect(Number.isFinite(val)).toBe(true);
    });
    expect(metrics.ratioLA).toBe(1);
    expect(metrics.ratioFM).toBe(1);
    expect(metrics.ratioPM).toBe(1);
    expect(metrics.ratioPF).toBe(1);
  });

  it('should always return a valid label from classification', () => {
    const validLabels = [
      'Redondo',
      'Cuadrado',
      'Corazón',
      'Diamante',
      'Alargado',
      'Triangular (Pera)',
      'Ovalado',
    ];

    const testCases = [
      extractGeometricMetrics(100, 100, 100, 100),
      extractGeometricMetrics(100, 50, 150, 200),
      extractGeometricMetrics(200, 200, 50, 100),
      extractGeometricMetrics(50, 200, 200, 50),
      extractGeometricMetrics(0, 0, 0, 0),
    ];

    testCases.forEach(metrics => {
      const label = classifyFaceShapeByMetrics(metrics);
      expect(validLabels).toContain(label);
    });
  });

  it('should accurately compute ratios from provided distances', () => {
    const metrics = extractGeometricMetrics(100, 80, 90, 150);
    expect(metrics.ratioLA).toBe(150 / 100);
    expect(metrics.ratioFM).toBe(80 / 90);
    expect(metrics.ratioPM).toBe(100 / 90);
    expect(metrics.ratioPF).toBe(100 / 80);
  });
});

// ============================================================================
// PROPOSED CANONICAL CONTRACT TESTS (Not yet implemented in production)
// ============================================================================

describe('Proposed Canonical Contract: normalizeFaceShape', () => {
  it('should handle accents, capitalization, spaces, and empty/unknown strings', () => {
    // Espacios, mayúsculas, y acentos
    expect(normalizeFaceShape('   OVALADO   ')).toBe('Ovalado');
    expect(normalizeFaceShape('CorAzoN')).toBe('Corazón');
    expect(normalizeFaceShape('TriángulO')).toBe('Triangular (Pera)');
    expect(normalizeFaceShape('Triangular INVERTIDO')).toBe('Corazón');

    // Casos desconocidos o vacíos no deben ser Ovalado silenciosamente
    expect(normalizeFaceShape('')).toBe('Indeterminado');
    expect(normalizeFaceShape('   ')).toBe('Indeterminado');
    expect(normalizeFaceShape(null as any)).toBe('Indeterminado');
    expect(normalizeFaceShape(undefined as any)).toBe('Indeterminado');
    expect(normalizeFaceShape('FormaInventada')).toBe('Indeterminado');
  });

  it('should correctly normalize aliases to the 8 canonical categories', () => {
    expect(normalizeFaceShape('Ovalado')).toBe('Ovalado');
    expect(normalizeFaceShape('Redondo')).toBe('Redondo');
    expect(normalizeFaceShape('Cuadrado')).toBe('Cuadrado');
    expect(normalizeFaceShape('Rectangular')).toBe('Rectangular');
    expect(normalizeFaceShape('Corazón')).toBe('Corazón');
    expect(normalizeFaceShape('Triangular Invertido')).toBe('Corazón');
    expect(normalizeFaceShape('Diamante')).toBe('Diamante');
    expect(normalizeFaceShape('Hexagonal')).toBe('Diamante');
    expect(normalizeFaceShape('Alargado')).toBe('Alargado');
    expect(normalizeFaceShape('Oblongo')).toBe('Alargado');
    expect(normalizeFaceShape('Triangular (Pera)')).toBe('Triangular (Pera)');
    expect(normalizeFaceShape('Triangular')).toBe('Triangular (Pera)');
    expect(normalizeFaceShape('Triangular (Pera)')).toBe('Triangular (Pera)');
  });
});

describe('Proposed Synthetic Cases for the 8 Canonical Categories', () => {
  it('Cuadrado vs Rectangular: Both have strong jaws, but Rectangular is significantly longer', () => {
    const metricsCuadrado = extractGeometricMetrics(140, 135, 135, 160);
    expect(metricsCuadrado.ratioLA).toBeLessThan(1.3);
    expect(metricsCuadrado.anchoMandib).toBeGreaterThan(140 * 0.9);

    const metricsRectangular = extractGeometricMetrics(140, 135, 135, 185);
    expect(metricsRectangular.ratioLA).toBeGreaterThan(1.3);
    expect(metricsRectangular.anchoMandib).toBeGreaterThan(140 * 0.9);
  });

  it('Alargado vs Rectangular: Both are long, but Alargado has softer (narrower) jaws', () => {
    const metricsRectangular = extractGeometricMetrics(140, 135, 135, 185);
    const metricsAlargado = extractGeometricMetrics(140, 125, 115, 195);
    expect(metricsAlargado.ratioLA).toBeGreaterThan(1.35);
    expect(metricsAlargado.anchoMandib).toBeLessThan(140 * 0.9);
  });

  it('Diamante vs Corazón: Both have narrow jaws, but Diamante has narrow forehead too', () => {
    const metricsCorazon = extractGeometricMetrics(140, 145, 100, 160);
    expect(metricsCorazon.ratioFM).toBeGreaterThan(1.15);
    expect(metricsCorazon.anchoFrente).toBeGreaterThan(140 * 0.95);

    const metricsDiamante = extractGeometricMetrics(140, 100, 100, 160);
    expect(metricsDiamante.anchoFrente).toBeLessThan(140 * 0.9);
    expect(metricsDiamante.anchoMandib).toBeLessThan(140 * 0.9);
  });

  it('Triangular (Pera) vs Cuadrado: Triangular has jaw WIDER than forehead', () => {
    const metricsCuadrado = extractGeometricMetrics(140, 135, 135, 160);
    const metricsTriangular = extractGeometricMetrics(140, 110, 145, 160);
    expect(metricsTriangular.anchoMandib).toBeGreaterThan(metricsTriangular.anchoFrente * 1.15);
  });
});

// ============================================================================
// PROPOSED DESIGN MATRIX (Will fail until classifyFaceShapeByMetrics is updated)
// ============================================================================

describe('Proposed Design Matrix (New Thresholds)', () => {
  describe('Unambiguous Cases', () => {
    it('Rostro largo con mandíbula fuerte: Rectangular', () => {
      // Metrics: Pomulos 140, Frente 135, Mandibula 135, Largo 185
      // ratioLA: 1.321
      // anchoMandib / anchoPomulos: 0.964
      // anchoFrente / anchoPomulos: 0.964
      // ratioFM: 1.000
      // ratioPM: 1.037
      // ratioPF: 1.037
      const metrics = extractGeometricMetrics(140, 135, 135, 185);
      expect(classifyFaceShapeByMetrics(metrics)).toBe('Rectangular');
    });

    it('Rostro largo con mandíbula suave: Alargado', () => {
      // Metrics: Pomulos 140, Frente 125, Mandibula 115, Largo 195
      // ratioLA: 1.393
      // anchoMandib / anchoPomulos: 0.821
      // anchoFrente / anchoPomulos: 0.893
      // ratioFM: 1.087
      // ratioPM: 1.217
      // ratioPF: 1.120
      const metrics = extractGeometricMetrics(140, 125, 115, 195);
      expect(classifyFaceShapeByMetrics(metrics)).toBe('Alargado');
    });

    it('Rostro intermedio con mandíbula suave: Ovalado', () => {
      // Metrics: Pomulos 140, Frente 125, Mandibula 115, Largo 175
      // ratioLA: 1.250
      // anchoMandib / anchoPomulos: 0.821
      // anchoFrente / anchoPomulos: 0.893
      // ratioFM: 1.087
      // ratioPM: 1.217
      // ratioPF: 1.120
      const metrics = extractGeometricMetrics(140, 125, 115, 175);
      expect(classifyFaceShapeByMetrics(metrics)).toBe('Ovalado');
    });

    it('Mandíbula más ancha que frente: Triangular (Pera)', () => {
      // Metrics: Pomulos 140, Frente 110, Mandibula 145, Largo 168
      // ratioLA: 1.200
      // anchoMandib / anchoPomulos: 1.036
      // anchoFrente / anchoPomulos: 0.786
      // ratioFM: 0.759
      // ratioPM: 0.966
      // ratioPF: 1.273
      const metrics = extractGeometricMetrics(140, 110, 145, 168);
      expect(classifyFaceShapeByMetrics(metrics)).toBe('Triangular (Pera)');
    });

    it('Frente ancha con mandíbula estrecha: Corazón', () => {
      // Metrics: Pomulos 140, Frente 145, Mandibula 100, Largo 168
      // ratioLA: 1.200
      // anchoMandib / anchoPomulos: 0.714
      // anchoFrente / anchoPomulos: 1.036
      // ratioFM: 1.450
      // ratioPM: 1.400
      // ratioPF: 0.966
      const metrics = extractGeometricMetrics(140, 145, 100, 168);
      expect(classifyFaceShapeByMetrics(metrics)).toBe('Corazón');
    });

    it('Pómulos dominantes con frente y mandíbula estrechos: Diamante', () => {
      // Metrics: Pomulos 140, Frente 100, Mandibula 100, Largo 168
      // ratioLA: 1.200
      // anchoMandib / anchoPomulos: 0.714
      // anchoFrente / anchoPomulos: 0.714
      // ratioFM: 1.000
      // ratioPM: 1.400
      // ratioPF: 1.400
      const metrics = extractGeometricMetrics(140, 100, 100, 168);
      expect(classifyFaceShapeByMetrics(metrics)).toBe('Diamante');
    });
  });

  describe('Boundary Cases', () => {
    it('ratioLA 1.30 con mandíbula suave (0.85): Alargado u Ovalado', () => {
      // Metrics: Pomulos 140, Frente 125, Mandibula 119, Largo 182
      // ratioLA: 1.300
      // anchoMandib / anchoPomulos: 0.850
      // anchoFrente / anchoPomulos: 0.893
      // ratioFM: 1.050
      // ratioPM: 1.176
      // ratioPF: 1.120
      const metrics = extractGeometricMetrics(140, 125, 119, 182);
      expect(classifyFaceShapeByMetrics(metrics)).toMatch(/Ovalado|Alargado/);
    });

    it('ratioLA 1.38 con mandíbula fuerte (0.95): Rectangular', () => {
      // Metrics: Pomulos 140, Frente 133, Mandibula 133, Largo 193
      // ratioLA: 1.379
      // anchoMandib / anchoPomulos: 0.950
      // anchoFrente / anchoPomulos: 0.950
      // ratioFM: 1.000
      // ratioPM: 1.053
      // ratioPF: 1.053
      const metrics = extractGeometricMetrics(140, 133, 133, 193);
      expect(classifyFaceShapeByMetrics(metrics)).toBe('Rectangular');
    });

    it('Mandíbula justo al umbral de fuerte (0.90) con ratioLA 1.20: Cuadrado', () => {
      // Metrics: Pomulos 140, Frente 133, Mandibula 126, Largo 168
      // ratioLA: 1.200
      // anchoMandib / anchoPomulos: 0.900
      // anchoFrente / anchoPomulos: 0.950
      // ratioFM: 1.056
      // ratioPM: 1.111
      // ratioPF: 1.053
      const metrics = extractGeometricMetrics(140, 133, 126, 168);
      expect(classifyFaceShapeByMetrics(metrics)).toBe('Cuadrado');
    });
  });

  describe('Ambiguous Cases', () => {
    it('Rostro corto con anchos iguales: ambiguo Redondo/Cuadrado', () => {
      // Metrics: Pomulos 140, Frente 140, Mandibula 140, Largo 150
      // ratioLA: 1.071
      // anchoMandib / anchoPomulos: 1.000
      // anchoFrente / anchoPomulos: 1.000
      // ratioFM: 1.000
      // ratioPM: 1.000
      // ratioPF: 1.000
      // Acceptable result: Without analyzing jaw corners precisely, both are mathematically valid.
      const metrics = extractGeometricMetrics(140, 140, 140, 150);
      expect(classifyFaceShapeByMetrics(metrics)).toMatch(/Redondo|Cuadrado/);
    });

    it('Rostro corto con pómulos mucho mayores: ambiguo Redondo/Diamante', () => {
      // Metrics: Pomulos 140, Frente 100, Mandibula 100, Largo 150
      // ratioLA: 1.071
      // anchoMandib / anchoPomulos: 0.714
      // anchoFrente / anchoPomulos: 0.714
      // ratioFM: 1.000
      // ratioPM: 1.400
      // ratioPF: 1.400
      // Acceptable result: Extremely short diamond or angular round face.
      const metrics = extractGeometricMetrics(140, 100, 100, 150);
      expect(classifyFaceShapeByMetrics(metrics)).toMatch(/Redondo|Diamante/);
    });
  });
});
