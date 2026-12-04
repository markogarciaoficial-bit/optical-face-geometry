export type CanonicalShape =
  | 'Ovalado'
  | 'Redondo'
  | 'Cuadrado'
  | 'Rectangular'
  | 'Corazón'
  | 'Diamante'
  | 'Alargado'
  | 'Triangular (Pera)'
  | 'Indeterminado';

// Helper to remove accents
const removeAccents = (str: string) => str.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export const normalizeFaceShape = (shape: string | undefined | null): CanonicalShape => {
  if (!shape) return 'Indeterminado';

  const raw = shape.trim().toLowerCase();
  if (raw === '') return 'Indeterminado';

  const normalized = removeAccents(raw);

  // Exact matching for distinct shapes
  if (normalized === 'triangular invertido') return 'Corazón';
  if (
    normalized === 'triangular (pera)' ||
    normalized === 'triangular' ||
    normalized === 'triangulo'
  )
    return 'Triangular (Pera)';
  if (normalized === 'corazon') return 'Corazón';
  if (normalized === 'hexagonal' || normalized === 'diamante') return 'Diamante';
  if (normalized === 'oblongo' || normalized === 'alargado') return 'Alargado';
  if (normalized === 'rectangular') return 'Rectangular';
  if (normalized === 'cuadrado') return 'Cuadrado';
  if (normalized === 'redondo') return 'Redondo';
  if (normalized === 'ovalado') return 'Ovalado';

  return 'Indeterminado';
};
