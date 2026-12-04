import * as THREE from 'three';
import { FaceLandmarks } from '../types/biometric';

// Indices de MediaPipe Face Mesh importantes para posicionamiento
const LANDMARKS = {
  NOSE_BRIDGE: 6, // Centro del puente nasal
  LEFT_EYE_INNER: 133, // Comisura interior ojo izquierdo
  RIGHT_EYE_INNER: 362, // Comisura interior ojo derecho
  LEFT_TEMPLE: 234, // Sien izquierda (aprox)
  RIGHT_TEMPLE: 454, // Sien derecha (aprox)
  TOP_HEAD: 10, // Parte superior central
  CHIN: 152, // Barbilla
};

export interface GlassesTransform {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: number;
}

/**
 * Convierte un punto Keypoint de MediaPipe a Vector3 de Three.js
 * invirtiendo ejes para coincidir con el espejo (mirror effect)
 */
const toVector3 = (kp: { x: number; y: number; z?: number }, scale: number = 10): THREE.Vector3 => {
  // Invertimos X y Y para coordenadas de pantalla/espejo
  // Z se divide para ajustar la profundidad (MediaPipe Z es relativo a la anchura de la cara)
  return new THREE.Vector3(
    -(kp.x - 0.5) * scale,
    -(kp.y - 0.5) * scale,
    -(kp.z || 0) / 10 // Factor de profundidad empírico, default a 0 si es undefined
  );
};

export const calculateGlassesTransform = (landmarks: FaceLandmarks): GlassesTransform | null => {
  if (!landmarks || !landmarks.keypoints || landmarks.keypoints.length === 0) return null;

  const scale = 10; // Debe coincidir con Face3DViewer

  // 1. Obtener vectores clave
  const nose = toVector3(landmarks.keypoints[LANDMARKS.NOSE_BRIDGE], scale);
  const leftTemple = toVector3(landmarks.keypoints[LANDMARKS.LEFT_TEMPLE], scale);
  const rightTemple = toVector3(landmarks.keypoints[LANDMARKS.RIGHT_TEMPLE], scale);
  const leftEye = toVector3(landmarks.keypoints[LANDMARKS.LEFT_EYE_INNER], scale);
  const rightEye = toVector3(landmarks.keypoints[LANDMARKS.RIGHT_EYE_INNER], scale);

  // 2. Calcular Centro (Posición)
  // Usamos el puente nasal, ajustado ligeramente hacia "adentro" o "afuera" según z
  const position: [number, number, number] = [nose.x, nose.y, nose.z + 0.5]; // Offset Z para que no atraviese

  // 3. Calcular Escala
  // Distancia entre sienes detectada vs ancho base de lentes (asumido 14cm -> ~2.8 unidades en nuestro espacio 3D aprox)
  // En nuestro espacio escalado, medimos la distancia real
  const faceWidth = leftTemple.distanceTo(rightTemple);
  const BASE_GLASSES_WIDTH = 3.0; // Ancho base del modelo 3D (ajustable según el modelo cargado)
  const modelScale = faceWidth / BASE_GLASSES_WIDTH;

  // 4. Calcular Rotación (Euler Angles)
  // Vector derecha (de sien izquierda a derecha)
  const rightVec = new THREE.Vector3().subVectors(rightTemple, leftTemple).normalize();

  // Vector arriba (aproximado usando nariz y frente)
  const topHead = toVector3(landmarks.keypoints[LANDMARKS.TOP_HEAD], scale);
  const upVecApprox = new THREE.Vector3().subVectors(topHead, nose).normalize();

  // Vector adelante (producto cruz para obtener la normal de la cara)
  const forwardVec = new THREE.Vector3().crossVectors(rightVec, upVecApprox).normalize();

  // Recalcular vector arriba real para ortogonalidad
  const upVec = new THREE.Vector3().crossVectors(forwardVec, rightVec).normalize();

  // Crear matriz de rotación
  const rotationMatrix = new THREE.Matrix4().makeBasis(rightVec, upVec, forwardVec);
  const euler = new THREE.Euler().setFromRotationMatrix(rotationMatrix);

  // Ajuste de coordenadas del modelo si es necesario (e.g. si el modelo mira hacia +Z o -Z)
  // Asumiendo modelo estándar alineado a +Z:
  return {
    position,
    rotation: [euler.x, euler.y, euler.z],
    scale: modelScale,
  };
};
