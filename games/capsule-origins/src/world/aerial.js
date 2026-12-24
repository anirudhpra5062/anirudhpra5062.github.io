// The map is an aerial photograph of the city itself, taken once while the game loads. Two prints:
//   flat - straight down, for the minimap (streets stay clear at any rotation)
//   tilt - the same view with height leaning north, so the towers stand up on the phone map; street level stays exact
import * as THREE from 'three';
import { renderer, scene } from '../engine/core.js';
import { ENV, updateSky, sun, hemi } from './sky.js';
import { CITY } from './city.js';
import { MAT } from '../engine/kit.js';

export const EXT = 484;                 // half the width of the photographed square, in meters
export const PHOTO = { flat: null, tilt: null };
export function photograph(keep = []) {
  const px = Math.min(2048, renderer.capabilities.maxTextureSize), cv = renderer.domElement, focus = new THREE.Vector3(), hour = ENV.hour, night = ENV.night;
  ENV.hour = 11; updateSky(0, 0, focus);
  // people, cars, sky and effects stay out of the picture
  const hidden = []; for (const o of scene.children) if (o.visible && !o.isLight && o !== sun.target && o !== CITY.group && !keep.includes(o)) { hidden.push(o); o.visible = false; }
  const sc = sun.shadow.camera, old = [sc.left, sc.right, sc.top, sc.bottom, sc.far, sun.shadow.normalBias]; sc.left = sc.bottom = -EXT * 1.15; sc.right = sc.top = EXT * 1.15; sc.far = 1400; sun.shadow.normalBias = 0.25; sc.updateProjectionMatrix();
  sun.position.set(-190, 640, 210); sun.intensity = 1.75; hemi.intensity = 0.8; const w = MAT.water, wo = [w.color.getHex(), w.roughness, w.metalness, w.envMapIntensity]; w.color.set(0x3f7fa6); w.roughness = 1; w.metalness = 0; w.envMapIntensity = 0; const fn = scene.fog.near, ff = scene.fog.far; scene.fog.near = 5000; scene.fog.far = 9000;
  const pr = renderer.getPixelRatio(), size = renderer.getSize(new THREE.Vector2()), H = 700;
  renderer.setPixelRatio(1); renderer.setSize(px, px, false);
  const cam = new THREE.OrthographicCamera(-EXT, EXT, EXT, -EXT, 1, 900); cam.position.set(0, H, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
  for (const [name, k] of [['flat', 0], ['tilt', 0.24]]) {
    cam.updateProjectionMatrix(); if (k) { cam.projectionMatrix.multiply(new THREE.Matrix4().set(1, 0, 0, 0, 0, 1, k, k * H, 0, 0, 1, 0, 0, 0, 0, 1)); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); }
    renderer.render(scene, cam);
    const c = document.createElement('canvas'); c.width = c.height = px; const x = c.getContext('2d'); x.drawImage(cv, 0, 0); PHOTO[name] = c;
  }
  w.color.set(wo[0]); w.roughness = wo[1]; w.metalness = wo[2]; w.envMapIntensity = wo[3];
  renderer.setPixelRatio(pr); renderer.setSize(size.x, size.y, false);
  [sc.left, sc.right, sc.top, sc.bottom, sc.far, sun.shadow.normalBias] = old; sc.updateProjectionMatrix(); scene.fog.near = fn; scene.fog.far = ff; for (const o of hidden) o.visible = true; ENV.hour = hour; ENV.night = night;
}
