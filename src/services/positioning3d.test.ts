import { describe, it, expect } from 'vitest';
import { calculateGlassesTransform } from './positioning3d';
import { FaceLandmarks } from '../types/biometric';
import * as THREE from 'three';

// Mock landmarks with minimal structure for testing
const createMockLandmarks = (keypoints: { x: number; y: number; z: number }[]): FaceLandmarks => ({
  keypoints: keypoints.map(k => ({ ...k, name: 'mock' })),
  box: {
    xMin: 0,
    yMin: 0,
    width: 100,
    height: 100,
  },
});

describe('Positioning3D Service', () => {
  // MediaPipe keypoints indices:
  // 6: Nose Bridge
  // 133: Left Eye Inner
  // 362: Right Eye Inner
  // 234: Left Temple
  // 454: Right Temple
  // 10: Top Head

  it('should return null for invalid landmarks', () => {
    expect(calculateGlassesTransform(null as any)).toBeNull();
    expect(calculateGlassesTransform({ keypoints: [] } as any)).toBeNull();
  });

  it('should calculate correct position center based on nose bridge', () => {
    // Mock a face centered at 0.5, 0.5
    // We need 468 points, but our function only accesses specific indices.
    // We'll create a sparse array or sufficiently large array.
    const points = new Array(468).fill({ x: 0, y: 0, z: 0 });

    // Set nose bridge (index 6) at center
    points[6] = { x: 0.5, y: 0.5, z: 0 };

    // Set temples to calculate scale/rotation defaults
    points[234] = { x: 0.4, y: 0.5, z: 0 }; // Left temple
    points[454] = { x: 0.6, y: 0.5, z: 0 }; // Right temple
    points[10] = { x: 0.5, y: 0.4, z: 0 }; // Top head

    const landmarks = createMockLandmarks(points);
    const transform = calculateGlassesTransform(landmarks);

    expect(transform).not.toBeNull();
    if (transform) {
      // With scale 10 and invert logic:
      // x: -(0.5 - 0.5) * 10 = 0
      // y: -(0.5 - 0.5) * 10 = 0
      // z: -0/10 + 0.5 = 0.5
      expect(transform.position[0]).toBeCloseTo(0);
      expect(transform.position[1]).toBeCloseTo(0);
      expect(transform.position[2]).toBeCloseTo(0.5);
    }
  });

  it('should calculate scale based on face width', () => {
    const points = new Array(468).fill({ x: 0, y: 0, z: 0 });

    // Face width = distance between temples
    // Left temple at x=0.3, Right temple at x=0.7 (Distance 0.4 in MP units)
    // Scaled distance: 0.4 * 10 = 4.0 units
    points[234] = { x: 0.3, y: 0.5, z: 0 };
    points[454] = { x: 0.7, y: 0.5, z: 0 };
    points[6] = { x: 0.5, y: 0.5, z: 0 }; // Nose
    points[10] = { x: 0.5, y: 0.4, z: 0 }; // Head top

    const landmarks = createMockLandmarks(points);
    const transform = calculateGlassesTransform(landmarks);

    // Base width is 3.0
    // Expected scale: 4.0 / 3.0 = 1.333...
    expect(transform?.scale).toBeCloseTo(4.0 / 3.0);
  });

  it('should detect rotation (yaw)', () => {
    const points = new Array(468).fill({ x: 0, y: 0, z: 0 });

    // Rotated face: Right temple is "deeper" (z) than left temple
    // Remember negative-z is forward/camera in Three.js standard, but specific to our toVector3
    // toVector3: z = -kp.z/10

    points[234] = { x: 0.4, y: 0.5, z: 10 }; // Left temple far
    points[454] = { x: 0.6, y: 0.5, z: -10 }; // Right temple close
    points[6] = { x: 0.5, y: 0.5, z: 0 };
    points[10] = { x: 0.5, y: 0.4, z: 0 };

    const landmarks = createMockLandmarks(points);
    const transform = calculateGlassesTransform(landmarks);

    // Should have non-zero Y rotation
    expect(transform?.rotation[1]).not.toBe(0);
  });
});
