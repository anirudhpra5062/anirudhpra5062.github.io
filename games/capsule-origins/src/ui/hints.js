// Capsule: Origins. In-world interaction highlights.
// The nearest thing you can use (a door, a person, a clue, the family car) gets a glowing ring on the ground
// and a floating key badge ("E · Go in") as you walk up. Once you are close enough to press the key,
// the ring pulses bright gold and the gold on-screen prompt shows exactly what to press.
import * as THREE from 'three';
import { scene, camera } from '../engine/core.js';

let ring, glow, badge, bctx, btex, lastKey = '';
const BW = 512, BH = 160;

function drawBadge(key, label, sub, ready) {
  const k = key + '|' + label + '|' + sub + '|' + ready; if (k === lastKey) return; lastKey = k;
  const x = bctx; x.clearRect(0, 0, BW, BH);
  x.font = '800 40px Nunito, sans-serif'; const lw = Math.min(BW - 140, x.measureText(label).width);
  x.font = '600 24px Nunito, sans-serif'; const sw = sub ? Math.min(BW - 140, x.measureText(sub).width) : 0;
  const w = Math.max(lw, sw) + 130, x0 = (BW - w) / 2, h = sub ? 124 : 92, y0 = (BH - h) / 2;
  x.fillStyle = ready ? 'rgba(14,18,30,0.92)' : 'rgba(14,18,30,0.7)'; x.beginPath(); x.roundRect(x0, y0, w, h, 22); x.fill();
  x.lineWidth = 4; x.strokeStyle = ready ? '#ffd84a' : 'rgba(255,216,74,0.45)'; x.stroke();
  // the key cap
  const kx = x0 + 18, ky = BH / 2 - 34; x.fillStyle = ready ? '#ffd84a' : '#c8b060'; x.beginPath(); x.roundRect(kx, ky, 68, 68, 14); x.fill();
  x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(kx + 6, ky + 58, 56, 6);
  x.fillStyle = '#141824'; x.font = '900 44px Montserrat, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(key, kx + 34, ky + 33);
  x.textAlign = 'left'; x.fillStyle = '#fff'; x.font = '800 40px Nunito, sans-serif'; x.fillText(label, x0 + 106, sub ? BH / 2 - 16 : BH / 2 + 2, BW - 140);
  if (sub) { x.fillStyle = '#b8c4dc'; x.font = '600 24px Nunito, sans-serif'; x.fillText(sub, x0 + 106, BH / 2 + 26, BW - 140); }
  btex.needsUpdate = true;
}

export function initHints() {
  ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.15, 48), new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false }));
  ring.rotation.x = -Math.PI / 2; ring.renderOrder = 5; scene.add(ring);
  const gc = document.createElement('canvas'); gc.width = gc.height = 128; const g = gc.getContext('2d'); const gr = g.createRadialGradient(64, 64, 8, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,216,74,0.55)'); gr.addColorStop(1, 'rgba(255,216,74,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  glow = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(gc), transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }));
  glow.rotation.x = -Math.PI / 2; glow.renderOrder = 4; scene.add(glow);
  const c = document.createElement('canvas'); c.width = BW; c.height = BH; bctx = c.getContext('2d'); btex = new THREE.CanvasTexture(c); btex.colorSpace = THREE.SRGBColorSpace; btex.anisotropy = 4;
  badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: btex, transparent: true, depthTest: false, toneMapped: false })); badge.renderOrder = 20; scene.add(badge);
  ring.visible = glow.visible = badge.visible = false;
}

// target: { x, z, y?, label, sub?, ready } or null
export function updateHints(dt, t, target) {
  if (!ring) return;
  const on = !!target; ring.visible = glow.visible = badge.visible = on; if (!on) { lastKey = ''; return; }
  const y = target.y || 0, ready = target.ready;
  badge.visible = !ready; // once in range the on-screen prompt takes over; the ring keeps pulsing
  drawBadge(target.key || 'E', target.label, target.sub || '', ready);
  const pulse = ready ? 1 + Math.sin(t * 6) * 0.12 : 1 + Math.sin(t * 2.5) * 0.06;
  ring.position.set(target.x, y + 0.06, target.z); ring.scale.setScalar(pulse * (ready ? 1.15 : 0.9)); ring.material.opacity = ready ? 0.95 : 0.45;
  glow.position.set(target.x, y + 0.04, target.z); glow.material.opacity = ready ? 0.9 + Math.sin(t * 6) * 0.1 : 0.4;
  const s = ready ? 1.35 : 1.15; const k = Math.min(1, Math.max(0.16, camera.position.distanceTo(badge.position) / 7)); badge.scale.set(4.2 * s * k, 3.2 * s * k * BH / BW, 1);
  if (camera.position.distanceTo(badge.position) < 3.4) badge.visible = false;
  badge.position.set(target.x, y + (target.h || 2.9) + Math.sin(t * 2) * 0.08, target.z); badge.material.opacity = ready ? 1 : 0.75;
}
