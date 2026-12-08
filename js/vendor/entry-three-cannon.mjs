import * as THREE from 'three';
import * as CANNON from 'cannon-es';

if (typeof window !== 'undefined') {
  window.THREE = THREE;
  window.CANNON = CANNON;
}
