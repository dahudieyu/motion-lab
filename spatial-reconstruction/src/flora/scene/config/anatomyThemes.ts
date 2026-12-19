import * as THREE from 'three'
import type { StyleId } from '../../types/flora'

interface AnatomyTheme {
  stemColor: THREE.Color
  calyxColor: THREE.Color
  roughness: number
  metalness: number
  clearcoat: number
  envMapIntensity: number
  bumpScale: number
  stemEmissive: THREE.Color
  stemEmissiveIntensity: number
  calyxEmissive: THREE.Color
  calyxEmissiveIntensity: number
  anatomyWireOpacity: number
  pistilColor: THREE.Color
  pistilEmissive: THREE.Color
  pistilEmissiveIntensity: number
  filamentColor: THREE.Color
  antherColor: THREE.Color
  antherEmissive: THREE.Color
  antherEmissiveIntensity: number
}

export const ANATOMY_THEMES: Record<StyleId, AnatomyTheme> = {
  celadon: {
    stemColor: new THREE.Color('#5B766B'),
    calyxColor: new THREE.Color('#648074'),
    roughness: 0.32,
    metalness: 0.05,
    clearcoat: 0.72,
    envMapIntensity: 0.85,
    bumpScale: 0.0,
    stemEmissive: new THREE.Color('#000000'),
    stemEmissiveIntensity: 0.0,
    calyxEmissive: new THREE.Color('#000000'),
    calyxEmissiveIntensity: 0.0,
    anatomyWireOpacity: 0.0,
    pistilColor: new THREE.Color('#D7C89C'),
    pistilEmissive: new THREE.Color('#8E7438'),
    pistilEmissiveIntensity: 0.2,
    filamentColor: new THREE.Color('#DFD4B8'),
    antherColor: new THREE.Color('#F2D590'),
    antherEmissive: new THREE.Color('#E0AC48'),
    antherEmissiveIntensity: 0.92,
  },
  mercury: {
    stemColor: new THREE.Color('#8E9CB2'),
    calyxColor: new THREE.Color('#98A6BC'),
    roughness: 0.11,
    metalness: 1.0,
    clearcoat: 0.0,
    envMapIntensity: 0.92,
    bumpScale: 0.0,
    stemEmissive: new THREE.Color('#000000'),
    stemEmissiveIntensity: 0.0,
    calyxEmissive: new THREE.Color('#000000'),
    calyxEmissiveIntensity: 0.0,
    anatomyWireOpacity: 0.0,
    pistilColor: new THREE.Color('#DCE6F6'),
    pistilEmissive: new THREE.Color('#6B82A6'),
    pistilEmissiveIntensity: 0.34,
    filamentColor: new THREE.Color('#DCE6F6'),
    antherColor: new THREE.Color('#EEF4FF'),
    antherEmissive: new THREE.Color('#B4D0FA'),
    antherEmissiveIntensity: 0.88,
  },
  telemetry: {
    stemColor: new THREE.Color('#04131B'),
    calyxColor: new THREE.Color('#04131B'),
    roughness: 0.36,
    metalness: 0.45,
    clearcoat: 0.1,
    envMapIntensity: 0.3,
    bumpScale: 0.0,
    stemEmissive: new THREE.Color('#0B4B63'),
    stemEmissiveIntensity: 0.44,
    calyxEmissive: new THREE.Color('#0B4B63'),
    calyxEmissiveIntensity: 0.58,
    anatomyWireOpacity: 0.24,
    pistilColor: new THREE.Color('#104B64'),
    pistilEmissive: new THREE.Color('#28DEFF'),
    pistilEmissiveIntensity: 0.72,
    filamentColor: new THREE.Color('#349AB8'),
    antherColor: new THREE.Color('#B8F8FF'),
    antherEmissive: new THREE.Color('#32E4FF'),
    antherEmissiveIntensity: 1.66,
  },
  prism: {
    stemColor: new THREE.Color('#172544'),
    calyxColor: new THREE.Color('#1B2C52'),
    roughness: 0.14,
    metalness: 0.25,
    clearcoat: 0.85,
    envMapIntensity: 0.92,
    bumpScale: 0.0,
    stemEmissive: new THREE.Color('#0A1836'),
    stemEmissiveIntensity: 0.18,
    calyxEmissive: new THREE.Color('#102248'),
    calyxEmissiveIntensity: 0.26,
    anatomyWireOpacity: 0.0,
    pistilColor: new THREE.Color('#E8BC6E'),
    pistilEmissive: new THREE.Color('#F29E34'),
    pistilEmissiveIntensity: 0.85,
    filamentColor: new THREE.Color('#F2D294'),
    antherColor: new THREE.Color('#FFE0A0'),
    antherEmissive: new THREE.Color('#FFB03E'),
    antherEmissiveIntensity: 1.72,
  },
  magma: {
    stemColor: new THREE.Color('#14100F'),
    calyxColor: new THREE.Color('#151110'),
    roughness: 0.95,
    metalness: 0.08,
    clearcoat: 0.0,
    envMapIntensity: 0.14,
    bumpScale: 0.055,
    stemEmissive: new THREE.Color('#220902'),
    stemEmissiveIntensity: 0.14,
    calyxEmissive: new THREE.Color('#3A1004'),
    calyxEmissiveIntensity: 0.4,
    anatomyWireOpacity: 0.0,
    pistilColor: new THREE.Color('#5A1C0B'),
    pistilEmissive: new THREE.Color('#FF5A14'),
    pistilEmissiveIntensity: 1.42,
    filamentColor: new THREE.Color('#7A341C'),
    antherColor: new THREE.Color('#FFCA86'),
    antherEmissive: new THREE.Color('#FF6618'),
    antherEmissiveIntensity: 2.32,
  },
  chimera: {
    stemColor: new THREE.Color('#1C1F2B'),
    calyxColor: new THREE.Color('#202330'),
    roughness: 0.28,
    metalness: 0.75,
    clearcoat: 0.12,
    envMapIntensity: 0.65,
    bumpScale: 0.012,
    stemEmissive: new THREE.Color('#0C101A'),
    stemEmissiveIntensity: 0.14,
    calyxEmissive: new THREE.Color('#161824'),
    calyxEmissiveIntensity: 0.2,
    anatomyWireOpacity: 0.08,
    pistilColor: new THREE.Color('#E8C580'),
    pistilEmissive: new THREE.Color('#F59F40'),
    pistilEmissiveIntensity: 1.05,
    filamentColor: new THREE.Color('#E2D0B0'),
    antherColor: new THREE.Color('#FFE8BA'),
    antherEmissive: new THREE.Color('#FFBC5C'),
    antherEmissiveIntensity: 1.98,
  },
}
