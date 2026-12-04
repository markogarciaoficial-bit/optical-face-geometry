// Biometric Analysis Types

export interface FaceLandmark {
  x: number;
  y: number;
  z?: number;
  name?: string;
}

export interface FaceLandmarks {
  keypoints: FaceLandmark[];
  box: {
    xMin: number;
    yMin: number;
    width: number;
    height: number;
  };
}

export interface FaceShape {
  shape:
    | 'Ovalado'
    | 'Redondo'
    | 'Cuadrado'
    | 'Rectangular'
    | 'Corazón'
    | 'Triángulo'
    | 'Diamante'
    | 'Alargado'
    | 'Triangular (Pera)'
    | 'Triangular Invertido'
    | 'Hexagonal';
  description: string;
  jaw: string;
  cheekbones: string;
  forehead: string;
  confidence: number;
  gonialAngle?: number; // Jaw angle in degrees
}

export interface ColorAnalysis {
  skinTone: string;
  undertone: 'Cálido' | 'Frío' | 'Neutro';
  eyeColor: string;
  hairColor: string;
  season: 'Primavera' | 'Verano' | 'Otoño' | 'Invierno';
  rgb: { r: number; g: number; b: number };
}

export interface FaceProportions {
  faceLength?: 'Corta' | 'Media' | 'Larga';
  faceWidth?: 'Estrecha' | 'Media' | 'Ancha';
  eyeSpacing?: 'Cercanos' | 'Normal' | 'Separados';
  facialIndex?: number;
  phiRatio?: number; // Face Length / Width vs 1.618
  eyebrowCollision?: boolean; // If frame top would cut eyebrows
  // Enhanced proportional analysis (Doc 1/2)
  facialThirds?: FacialThirds;
  facialFifths?: FacialFifths;
}

export interface FaceMeasurements {
  faceWidthMm: number;
  faceLengthMm: number;
  ipd: number; // Interpupillary distance in mm
  bridgeWidth: number;
  templeWidth: number;
  zygomaticWidth?: number;
  gonialWidth?: number;
  // Enhanced nasal analysis
  nasalMorphology?: NasalMorphology;
}

export interface BiometricAnalysisResult {
  faceShape: FaceShape;
  colorAnalysis: ColorAnalysis;
  proportions: FaceProportions;
  measurements: FaceMeasurements;
  keyCharacteristics: string[];
  recommendations: {
    shapes: string[];
    colors: string[];
    bridgeType: string;
    templeStyle: string;
  };
  landmarks: FaceLandmarks;
  capturedImage: string; // Base64 image
  timestamp: number;
  // Enhanced premium output
  premiumVerdict?: PremiumVerdict;
}

export interface ScanQuality {
  isGood: boolean;
  issues: string[];
  score: number; // 0-100
  instruction:
    | 'move-closer'
    | 'move-farther'
    | 'move-left'
    | 'move-right'
    | 'move-up'
    | 'move-down'
    | 'hold-position'
    | 'align-face';
}

// ── Enhanced Biometric Types (Docs 1-5 Integration) ──────────────────────────

/** Análisis de Tercios Faciales Horizontales (Doc 1/2) */
export interface FacialThirds {
  upperThirdPx: number; // Cabello → Cejas
  middleThirdPx: number; // Cejas → Base nasal
  lowerThirdPx: number; // Base nasal → Mentón
  dominantThird: 'superior' | 'medio' | 'inferior' | 'equilibrado';
  phiBalance?: number; // Ratio comparing thirds (goal: equity)
  compensationNote: string; // Cómo compensar con el armazón
}

/** Análisis de Quintos Verticales (Doc 1/2) */
export interface FacialFifths {
  fifths: number[]; // 5 columnas (px)
  isBalanced: boolean;
  frameWidthRecommendation: string; // Coincide con 1er y 5to segmento
}

/** Morfología Nasal para recomendación de puente (Doc 2/4) */
export interface NasalMorphology {
  type:
    | 'Griega'
    | 'Aguileña'
    | 'Romana'
    | 'Respingada'
    | 'Ancha'
    | 'Pequeña'
    | 'Recta'
    | 'Estrecha';
  bridgeHeight: 'Alto' | 'Medio' | 'Bajo';
  nasalLength: 'Larga' | 'Media' | 'Corta';
  nasalWidth: 'Ancha' | 'Media' | 'Estrecha';
  bridgeWidthMm: number;
  nasalHeightRatio: number; // Ratio altura/anchura nasal
  phiNasalRatio?: number; // Comparison to 1.618
  recommendedBridgeType: string;
  recommendedBridgeSizeMm: string;
}

/** Nivel de Contraste Personal (Doc 3, Sección 2) */
export type ContrastLevel = 'Alto' | 'Medio' | 'Bajo';

/** Sub-estación cromática (12 subestaciones — Doc 3) */
export type ColorSubSeason =
  | 'Primavera Clara'
  | 'Primavera Brillante'
  | 'Primavera Cálida'
  | 'Verano Claro'
  | 'Verano Suave'
  | 'Verano Frío'
  | 'Otoño Suave'
  | 'Otoño Cálido'
  | 'Otoño Profundo'
  | 'Invierno Brillante'
  | 'Invierno Profundo'
  | 'Invierno Frío';

/** Análisis de color extendido */
export interface ExtendedColorAnalysis extends ColorAnalysis {
  contrastLevel: ContrastLevel;
  subSeason: ColorSubSeason;
  eyeImpactColors: string[]; // Colores por resonancia/complementariedad
  hairImpactColors: string[]; // Colores que armonizan con el cabello
  /** Procedencia cromática.
   *  'landmarks'             = análisis real por malla facial MediaPipe.
   *  'pixel-sample-fallback' = muestreo central 100×100 sin landmarks. */
  source: 'landmarks' | 'pixel-sample-fallback';
}

/** Payload tipado estricto enviado a /api/analyze para Gemini */
export interface BiometricAnalysisPayload {
  faceShape: { shape: string };
  colorAnalysis: {
    season: ColorAnalysis['season'];
    undertone: ColorAnalysis['undertone'];
    subSeason: ColorSubSeason;
    rgb: { r: number; g: number; b: number };
    eyeColor: string;
    hairColor: string;
    contrastLevel: ContrastLevel;
    source: 'landmarks' | 'pixel-sample-fallback';
  };
  measurements: {
    ipd: number;
    faceWidthMm: number;
    bridgeWidth: number;
    faceHeightMm: number;
    jawWidthMm: number;
    templeWidth?: number;
  };
  proportions: {
    facialThirds: {
      description: string;
      compensationNote: string;
    };
  };
}

/** JSON de Salida Premium — Formato de Veredicto Final (Fase 5 del Protocolo) */
export interface PremiumVerdict {
  analisis_biometrico: {
    rostro_identificado: string;
    estacion_colorimetria: string;
    diagnostico_perfil: string;
  };
  parametros_busqueda_catalogo: {
    forma_armazon_ideal: string[];
    material_recomendado: string[];
    tipo_puente_requerido: string;
    paleta_colores_acetato: string[];
    paleta_colores_metal: string[];
    colores_prohibidos: string[];
  };
  veredicto_premium: {
    explicacion_tecnica: string;
    explicacion_color: string;
    alerta_ergonomica: string;
  };
}

// ── Taxonomía Óptica y Renders 3D (Fase 2) ───────────────────────────────────

export type OpticalSilhouette =
  | 'Rectangular'
  | 'Cuadrado'
  | 'Redondo'
  | 'Ovalado'
  | 'Hexagonal'
  | 'Aviador'
  | 'Cat-Eye'
  | 'Mariposa'
  | 'Wayfarer'
  | 'Pantó'
  | 'Geométrico'
  | 'Oversized';

export type OpticalStructure =
  | 'Full-Rim'
  | 'Semi-Rimless'
  | 'Browline'
  | 'Rimless';

export interface RecommendedFrame {
  id: string;
  name: string;
  reason: string;
  silhouette: OpticalSilhouette;
  structure: OpticalStructure;
}
