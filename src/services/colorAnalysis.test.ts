import { describe, it, expect } from 'vitest';
import {
  classifySkinTone,
  classifyUndertone,
  classifyEyeColor,
  classifyHairColor,
  determineColorSeason,
} from './colorAnalysis';

// Helper to create mock color data
const createMockColor = (r: number, g: number, b: number) => ({
  r,
  g,
  b,
  a: 255,
});

describe('Color Analysis Service - Unit Tests', () => {
  describe('Skin Tone Classification', () => {
    it('should classify very light skin', () => {
      expect(classifySkinTone(createMockColor(255, 255, 250))).toBe('Piel muy clara');
    });

    it('should classify dark skin', () => {
      expect(classifySkinTone(createMockColor(40, 30, 20))).toBe('Piel muy oscura');
    });
  });

  describe('Undertone Detection (Inclusive)', () => {
    // Fitzpatrick I: Pale white
    it('should correctly analyze varying undertones in light skin', () => {
      // Cool light (Blue dominant over Red for current logic)
      expect(classifyUndertone(createMockColor(200, 200, 220))).toBe('Frío'); // More B than R
      // Warm light
      expect(classifyUndertone(createMockColor(255, 230, 200))).toBe('Cálido');
    });

    // Fitzpatrick VI: Deeply pigmented dark brown to black
    it('should correctly analyze deep dark skin tones', () => {
      // Warm deep (Reddish)
      expect(classifyUndertone(createMockColor(80, 50, 40))).toBe('Cálido');
      // Cool deep (Blueish/Ebony)
      expect(classifyUndertone(createMockColor(50, 50, 70))).toBe('Frío');
    });

    // Olive undertones (common in Mediterranean/Asian/Latin skins)
    it('should handle neutral/olive undertones', () => {
      // Olive often has balanced R/G or slightly cool
      expect(classifyUndertone(createMockColor(200, 200, 150))).toBe('Neutro');
    });
  });

  describe('Season Color Analysis', () => {
    it('should identify Winter season', () => {
      // Cool + Dark -> Winter
      const skin = createMockColor(255, 200, 220); // Cool light skin (can be winter if high contrast, but here simplified logic)
      // Let's force cool undertone check:
      // logic: undertone === 'Frío' && brightness < 140 -> Invierno

      // Testing the specific logic branch for Invierno:
      const darkCoolSkin = createMockColor(100, 80, 120); // Cool + Darker
      const result = determineColorSeason(darkCoolSkin);
      expect(result).toBe('Invierno');
    });

    it('should identify Spring season', () => {
      // Warm + Light -> Spring
      const warmLightSkin = createMockColor(250, 220, 180);
      const result = determineColorSeason(warmLightSkin);
      expect(result).toBe('Primavera');
    });

    it('should identify Autumn season', () => {
      // Warm + Dark -> Autumn
      const warmDarkSkin = createMockColor(130, 100, 80);
      const result = determineColorSeason(warmDarkSkin);
      expect(result).toBe('Otoño');
    });

    it('should identify Summer season', () => {
      // Cool + Light -> Summer
      // Logic requires Cool: (r - b) < -10  => b > r + 10
      const coolLightSkin = createMockColor(200, 200, 220); // Blueish tint
      const result = determineColorSeason(coolLightSkin);
      expect(result).toBe('Verano');
    });
  });
});
