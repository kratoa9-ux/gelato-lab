import * as THREE from 'three';

export interface StudioTextures {
  marbleAlbedo: THREE.CanvasTexture;
  marbleRoughness: THREE.CanvasTexture;
  gelatoBump: THREE.CanvasTexture;
  waffleAlbedo: THREE.CanvasTexture;
  waffleBump: THREE.CanvasTexture;
  tableRoughness: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function createCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createStudioTextures(maxAnisotropy: number): StudioTextures {
  // 1. Carrara marble albedo + roughness
  const [marbleCanvas, mCtx] = createCanvas(512);
  mCtx.fillStyle = '#F7F4EE';
  mCtx.fillRect(0, 0, 512, 512);

  // Soft cloudy patches
  for (let i = 0; i < 42; i++) {
    const x = ((i * 97) % 512);
    const y = ((i * 173) % 512);
    const r = 45 + (i % 5) * 18;
    const grad = mCtx.createRadialGradient(x, y, 4, x, y, r);
    grad.addColorStop(0, 'rgba(205, 200, 194, 0.20)');
    grad.addColorStop(1, 'rgba(205, 200, 194, 0)');
    mCtx.fillStyle = grad;
    mCtx.beginPath();
    mCtx.arc(x, y, r, 0, Math.PI * 2);
    mCtx.fill();
  }

  // Organic grey mineral veins
  for (let v = 0; v < 18; v++) {
    mCtx.strokeStyle = v % 3 === 0 ? 'rgba(138, 134, 132, 0.32)' : 'rgba(176, 172, 168, 0.24)';
    mCtx.lineWidth = v % 4 === 0 ? 2.2 : 1.1;
    mCtx.beginPath();
    let vx = (v * 61) % 512;
    let vy = 0;
    mCtx.moveTo(vx, vy);
    for (let step = 1; step <= 16; step++) {
      vy = (step / 16) * 512;
      vx += Math.sin(step * 0.9 + v * 1.7) * 18 + Math.cos(step * 2.1 + v) * 6;
      mCtx.lineTo(vx, vy);
    }
    mCtx.stroke();
  }

  const marbleAlbedo = new THREE.CanvasTexture(marbleCanvas);
  marbleAlbedo.colorSpace = THREE.SRGBColorSpace;
  marbleAlbedo.wrapS = THREE.RepeatWrapping;
  marbleAlbedo.wrapT = THREE.RepeatWrapping;
  marbleAlbedo.anisotropy = maxAnisotropy;

  const [marbleRoughCanvas, mrCtx] = createCanvas(256);
  mrCtx.fillStyle = '#3A3A3A';
  mrCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 60; i++) {
    mrCtx.fillStyle = i % 2 === 0 ? 'rgba(90,90,90,0.22)' : 'rgba(25,25,25,0.22)';
    mrCtx.fillRect((i * 41) % 256, (i * 73) % 256, 28, 6);
  }
  const marbleRoughness = new THREE.CanvasTexture(marbleRoughCanvas);
  marbleRoughness.wrapS = THREE.RepeatWrapping;
  marbleRoughness.wrapT = THREE.RepeatWrapping;
  marbleRoughness.anisotropy = maxAnisotropy;

  // 2. Gelato whipped micro-relief bump map
  const [gelatoCanvas, gCtx] = createCanvas(256);
  gCtx.fillStyle = '#808080';
  gCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 220; i++) {
    const x = (i * 53) % 256;
    const y = (i * 89) % 256;
    const r = 6 + (i % 7) * 2.5;
    const grad = gCtx.createRadialGradient(x, y, 1, x, y, r);
    grad.addColorStop(0, i % 2 === 0 ? 'rgba(235,235,235,0.38)' : 'rgba(30,30,30,0.34)');
    grad.addColorStop(1, 'rgba(128,128,128,0)');
    gCtx.fillStyle = grad;
    gCtx.beginPath();
    gCtx.arc(x, y, r, 0, Math.PI * 2);
    gCtx.fill();
  }
  const gelatoBump = new THREE.CanvasTexture(gelatoCanvas);
  gelatoBump.wrapS = THREE.RepeatWrapping;
  gelatoBump.wrapT = THREE.RepeatWrapping;
  gelatoBump.repeat.set(2, 2);

  // 3. Waffle cone diamond grid albedo & bump
  const [waffleCanvas, wCtx] = createCanvas(256);
  wCtx.fillStyle = '#CFA063';
  wCtx.fillRect(0, 0, 256, 256);
  const [waffleBumpCanvas, wbCtx] = createCanvas(256);
  wbCtx.fillStyle = '#555555';
  wbCtx.fillRect(0, 0, 256, 256);

  wCtx.strokeStyle = '#9E6E38';
  wCtx.lineWidth = 4;
  wbCtx.strokeStyle = '#E5E5E5';
  wbCtx.lineWidth = 5;
  for (let i = -256; i <= 512; i += 24) {
    wCtx.beginPath();
    wCtx.moveTo(i, 0);
    wCtx.lineTo(i + 256, 256);
    wCtx.moveTo(i, 256);
    wCtx.lineTo(i + 256, 0);
    wCtx.stroke();

    wbCtx.beginPath();
    wbCtx.moveTo(i, 0);
    wbCtx.lineTo(i + 256, 256);
    wbCtx.moveTo(i, 256);
    wbCtx.lineTo(i + 256, 0);
    wbCtx.stroke();
  }

  const waffleAlbedo = new THREE.CanvasTexture(waffleCanvas);
  waffleAlbedo.colorSpace = THREE.SRGBColorSpace;
  waffleAlbedo.wrapS = THREE.RepeatWrapping;
  waffleAlbedo.wrapT = THREE.RepeatWrapping;
  waffleAlbedo.repeat.set(3, 3);
  waffleAlbedo.anisotropy = maxAnisotropy;

  const waffleBump = new THREE.CanvasTexture(waffleBumpCanvas);
  waffleBump.wrapS = THREE.RepeatWrapping;
  waffleBump.wrapT = THREE.RepeatWrapping;
  waffleBump.repeat.set(3, 3);
  waffleBump.anisotropy = maxAnisotropy;

  // 4. Table matte linen roughness
  const [tableCanvas, tCtx] = createCanvas(256);
  tCtx.fillStyle = '#C8C8C8';
  tCtx.fillRect(0, 0, 256, 256);
  tCtx.strokeStyle = 'rgba(170,170,170,0.45)';
  tCtx.lineWidth = 1;
  for (let i = 0; i < 256; i += 4) {
    tCtx.beginPath();
    tCtx.moveTo(i, 0);
    tCtx.lineTo(i, 256);
    tCtx.moveTo(0, i);
    tCtx.lineTo(256, i);
    tCtx.stroke();
  }
  const tableRoughness = new THREE.CanvasTexture(tableCanvas);
  tableRoughness.wrapS = THREE.RepeatWrapping;
  tableRoughness.wrapT = THREE.RepeatWrapping;
  tableRoughness.repeat.set(16, 16);

  // 5. Soft radial contact shadow
  const [shadowCanvas, sCtx] = createCanvas(256);
  const sGrad = sCtx.createRadialGradient(128, 128, 18, 128, 128, 124);
  sGrad.addColorStop(0, 'rgba(20, 10, 35, 0.92)');
  sGrad.addColorStop(0.52, 'rgba(20, 10, 35, 0.42)');
  sGrad.addColorStop(1, 'rgba(20, 10, 35, 0)');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 256, 256);
  const contactShadow = new THREE.CanvasTexture(shadowCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  return {
    marbleAlbedo,
    marbleRoughness,
    gelatoBump,
    waffleAlbedo,
    waffleBump,
    tableRoughness,
    contactShadow,
    dispose() {
      marbleAlbedo.dispose();
      marbleRoughness.dispose();
      gelatoBump.dispose();
      waffleAlbedo.dispose();
      waffleBump.dispose();
      tableRoughness.dispose();
      contactShadow.dispose();
    },
  };
}
