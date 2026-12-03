import * as THREE from 'three';
import type { FlavourSpec } from '../data/flavours';
import type { StudioTextures } from './proceduralTextures';

export interface BowlRig {
  root: THREE.Group;
  vesselGroup: THREE.Group;
  scoopsGroup: THREE.Group;
  toppingsGroup: THREE.Group;
  flavourIndex: number;
}

export const DECK_TOP_Y = 0.46;
export const RING_RADIUS = 2.15;

export function buildMarbleLazySusan(textures: StudioTextures): THREE.Group {
  const group = new THREE.Group();
  group.name = 'marble-lazy-susan';

  // 1. Walnut pedestal base (flush on ground y=0)
  const baseGeo = new THREE.CylinderGeometry(1.45, 1.55, 0.16, 48);
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x3f2a21,
    roughness: 0.72,
    metalness: 0.04,
  });
  const baseMesh = new THREE.Mesh(baseGeo, baseMat);
  baseMesh.position.y = 0.08;
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  group.add(baseMesh);

  // 2. Satin brass lazy-susan bearing collar
  const bearingGeo = new THREE.CylinderGeometry(1.22, 1.32, 0.10, 48);
  const brassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdcb464,
    metalness: 0.92,
    roughness: 0.22,
    clearcoat: 0.25,
  });
  const bearingMesh = new THREE.Mesh(bearingGeo, brassMat);
  bearingMesh.position.y = 0.21;
  bearingMesh.castShadow = true;
  group.add(bearingMesh);

  // 3. Beveled Carrara marble annulus deck (LatheGeometry with inner cavity + chamfered lip)
  const deckProfile = [
    new THREE.Vector2(1.52, 0.26),
    new THREE.Vector2(2.82, 0.26),
    new THREE.Vector2(2.88, 0.30),
    new THREE.Vector2(2.88, 0.43),
    new THREE.Vector2(2.83, DECK_TOP_Y),
    new THREE.Vector2(1.56, DECK_TOP_Y),
    new THREE.Vector2(1.50, 0.42),
    new THREE.Vector2(1.50, 0.30),
    new THREE.Vector2(1.52, 0.26),
  ];
  const deckGeo = new THREE.LatheGeometry(deckProfile, 72);
  const marbleMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: textures.marbleAlbedo,
    roughnessMap: textures.marbleRoughness,
    roughness: 0.24,
    metalness: 0.02,
    clearcoat: 0.55,
    clearcoatRoughness: 0.18,
  });
  const deckMesh = new THREE.Mesh(deckGeo, marbleMat);
  deckMesh.castShadow = true;
  deckMesh.receiveShadow = true;
  group.add(deckMesh);

  // 4. Brushed gold outer rim trim
  const outerRimGeo = new THREE.TorusGeometry(2.86, 0.028, 14, 72);
  outerRimGeo.rotateX(Math.PI / 2);
  const outerRim = new THREE.Mesh(outerRimGeo, brassMat);
  outerRim.position.y = 0.44;
  group.add(outerRim);

  // 5. Brushed gold inner rim trim
  const innerRimGeo = new THREE.TorusGeometry(1.53, 0.022, 14, 64);
  innerRimGeo.rotateX(Math.PI / 2);
  const innerRim = new THREE.Mesh(innerRimGeo, brassMat);
  innerRim.position.y = 0.44;
  group.add(innerRim);

  return group;
}

function createSculptedScoopGeometry(radius: number, seed: number): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(radius, 28, 22);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const angle = Math.atan2(z, x);
    const swirl = Math.sin(angle * 4 + y * 9 + seed) * 0.028;
    const ridge = Math.cos(y * 16 + angle * 2 + seed) * 0.014;
    const flattenBottom = y < -radius * 0.35 ? 0.84 : 1.0;
    const scale = 1 + swirl + ridge;
    pos.setXYZ(i, x * scale, y * flattenBottom * (1 + ridge * 0.5), z * scale);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildFlavourToppings(
  flavour: FlavourSpec,
  scoopCenters: [number, number, number][],
  goldMat: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();

  if (flavour.toppingStyle === 'berry') {
    const berryMat = new THREE.MeshStandardMaterial({ color: 0xb91c48, roughness: 0.42 });
    const blueMat = new THREE.MeshStandardMaterial({ color: 0x263268, roughness: 0.35 });
    const petalMat = new THREE.MeshStandardMaterial({
      color: 0xd96688,
      roughness: 0.58,
      side: THREE.DoubleSide,
    });
    // Freeze-dried crumble on scoop 0
    for (let i = 0; i < 6; i++) {
      const bit = new THREE.Mesh(new THREE.DodecahedronGeometry(0.032, 0), berryMat);
      const a = (i / 6) * Math.PI * 2;
      bit.position.set(scoopCenters[0][0] + Math.cos(a) * 0.14, scoopCenters[0][1] + 0.25, scoopCenters[0][2] + Math.sin(a) * 0.14);
      group.add(bit);
    }
    // Rose petals on scoop 1
    for (let i = 0; i < 4; i++) {
      const petal = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.04, 0.012, 8), petalMat);
      const a = i * 1.4;
      petal.position.set(scoopCenters[1][0] + Math.cos(a) * 0.12, scoopCenters[1][1] + 0.26, scoopCenters[1][2] + Math.sin(a) * 0.12);
      petal.rotation.set(0.3, a, 0.2);
      group.add(petal);
    }
    // Raspberry + 2 blueberries on scoop 2
    const rasp = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 12), berryMat);
    rasp.position.set(scoopCenters[2][0], scoopCenters[2][1] + 0.29, scoopCenters[2][2]);
    group.add(rasp);
    for (let b = 0; b < 2; b++) {
      const bb = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), blueMat);
      bb.position.set(scoopCenters[2][0] + (b === 0 ? -0.1 : 0.1), scoopCenters[2][1] + 0.26, scoopCenters[2][2] + 0.08);
      group.add(bb);
    }
  } else if (flavour.toppingStyle === 'pistachio') {
    const nutMat = new THREE.MeshStandardMaterial({ color: 0x6f8b33, roughness: 0.52 });
    const chocMat = new THREE.MeshPhysicalMaterial({ color: 0xfbf4e2, roughness: 0.28, clearcoat: 0.3 });
    for (let i = 0; i < 7; i++) {
      const nut = new THREE.Mesh(new THREE.DodecahedronGeometry(0.036, 0), nutMat);
      const a = (i / 7) * Math.PI * 2;
      nut.scale.set(1.2, 0.7, 0.8);
      nut.position.set(scoopCenters[0][0] + Math.cos(a) * 0.13, scoopCenters[0][1] + 0.25, scoopCenters[0][2] + Math.sin(a) * 0.13);
      group.add(nut);
    }
    for (let i = 0; i < 4; i++) {
      const curl = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.015, 8, 16, Math.PI * 1.2), chocMat);
      curl.position.set(scoopCenters[2][0] + (i - 1.5) * 0.07, scoopCenters[2][1] + 0.26, scoopCenters[2][2] + (i % 2 === 0 ? 0.06 : -0.06));
      curl.rotation.set(0.7, i * 0.8, 0.3);
      group.add(curl);
    }
  } else if (flavour.toppingStyle === 'mango') {
    const mangoMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.26 });
    const peachMat = new THREE.MeshStandardMaterial({ color: 0xf47f5d, roughness: 0.36 });
    const seedMat = new THREE.MeshStandardMaterial({ color: 0x2f1c0b, roughness: 0.3 });
    for (let i = 0; i < 4; i++) {
      const cube = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.075), mangoMat);
      cube.position.set(scoopCenters[0][0] + (i - 1.5) * 0.08, scoopCenters[0][1] + 0.26, scoopCenters[0][2] + (i % 2 ? 0.07 : -0.07));
      cube.rotation.set(0.3 * i, 0.5 * i, 0.2);
      group.add(cube);
    }
    const peachShape = new THREE.Shape();
    peachShape.absarc(0, 0, 0.14, 0.15, Math.PI - 0.15, false);
    peachShape.absarc(0, -0.03, 0.09, Math.PI - 0.2, 0.2, true);
    const peachGeo = new THREE.ExtrudeGeometry(peachShape, {
      depth: 0.032,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 2,
    });
    const peachSlice = new THREE.Mesh(peachGeo, peachMat);
    peachSlice.position.set(scoopCenters[1][0], scoopCenters[1][1] + 0.24, scoopCenters[1][2]);
    peachSlice.rotation.set(-0.5, 0.3, 0.2);
    group.add(peachSlice);
    for (let i = 0; i < 6; i++) {
      const seed = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), seedMat);
      seed.scale.set(1.3, 0.6, 0.9);
      const a = (i / 6) * Math.PI * 2;
      seed.position.set(scoopCenters[2][0] + Math.cos(a) * 0.12, scoopCenters[2][1] + 0.25, scoopCenters[2][2] + Math.sin(a) * 0.12);
      group.add(seed);
    }
  } else if (flavour.toppingStyle === 'choc') {
    const shardMat = new THREE.MeshStandardMaterial({ color: 0x2b1610, roughness: 0.38 });
    const nutMat = new THREE.MeshStandardMaterial({ color: 0xc29364, roughness: 0.56 });
    const beanMat = new THREE.MeshStandardMaterial({ color: 0x3b2013, roughness: 0.32 });
    for (let i = 0; i < 4; i++) {
      const shard = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.016, 0.075), shardMat);
      shard.position.set(scoopCenters[0][0] + (i - 1.5) * 0.06, scoopCenters[0][1] + 0.26, scoopCenters[0][2]);
      shard.rotation.set(0.5, i * 0.7, 0.3);
      group.add(shard);
    }
    for (let i = 0; i < 5; i++) {
      const haz = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), nutMat);
      const a = (i / 5) * Math.PI * 2;
      haz.position.set(scoopCenters[1][0] + Math.cos(a) * 0.12, scoopCenters[1][1] + 0.25, scoopCenters[1][2] + Math.sin(a) * 0.12);
      group.add(haz);
    }
    for (let i = 0; i < 3; i++) {
      const bean = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), beanMat);
      bean.scale.set(1.35, 0.75, 0.95);
      const a = (i / 3) * Math.PI * 2;
      bean.position.set(scoopCenters[2][0] + Math.cos(a) * 0.07, scoopCenters[2][1] + 0.27, scoopCenters[2][2] + Math.sin(a) * 0.07);
      bean.rotation.y = a;
      group.add(bean);
    }
  } else {
    const blueMat = new THREE.MeshStandardMaterial({ color: 0x263268, roughness: 0.34 });
    const lavMat = new THREE.MeshStandardMaterial({ color: 0x7e5ca6, roughness: 0.68 });
    for (let i = 0; i < 4; i++) {
      const bb = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), blueMat);
      const a = (i / 4) * Math.PI * 2;
      bb.position.set(scoopCenters[0][0] + Math.cos(a) * 0.09, scoopCenters[0][1] + 0.27, scoopCenters[0][2] + Math.sin(a) * 0.09);
      group.add(bb);
    }
    for (let i = 0; i < 6; i++) {
      const bud = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.04, 4, 6), lavMat);
      const a = (i / 6) * Math.PI * 2;
      bud.position.set(scoopCenters[1][0] + Math.cos(a) * 0.12, scoopCenters[1][1] + 0.26, scoopCenters[1][2] + Math.sin(a) * 0.12);
      bud.rotation.set(0.6, a, 0.4);
      group.add(bud);
    }
    // Subtle gold leaf accent on pale lilac scoop
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.008, 0.04), goldMat);
    leaf.position.set(scoopCenters[2][0], scoopCenters[2][1] + 0.27, scoopCenters[2][2]);
    leaf.rotation.set(0.2, 0.5, -0.1);
    group.add(leaf);
  }

  return group;
}

export function buildGelatoBowlGroup(
  flavour: FlavourSpec,
  flavourIndex: number,
  textures: StudioTextures,
  isSoftwareGl: boolean,
): BowlRig {
  const root = new THREE.Group();
  root.name = `bowl-${flavour.id}`;

  const vesselGroup = new THREE.Group();
  const scoopsGroup = new THREE.Group();

  // Soft radial contact shadow disc directly on marble deck
  const shadowGeo = new THREE.CircleGeometry(0.72, 36);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = 0.015;
  root.add(shadowMesh);

  // Ceramic coupe LatheGeometry (pivoted at y=0)
  const coupeProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.36, 0.0),
    new THREE.Vector2(0.38, 0.06),
    new THREE.Vector2(0.56, 0.16),
    new THREE.Vector2(0.68, 0.34),
    new THREE.Vector2(0.71, 0.46),
    new THREE.Vector2(0.66, 0.47),
    new THREE.Vector2(0.58, 0.28),
    new THREE.Vector2(0.34, 0.14),
    new THREE.Vector2(0.0, 0.13),
  ];
  const coupeGeo = new THREE.LatheGeometry(coupeProfile, 48);
  const coupeMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(flavour.cupColor),
    roughness: flavour.cupRoughness,
    metalness: flavour.cupMetalness,
    clearcoat: isSoftwareGl ? 0.3 : flavour.cupRoughness < 0.3 ? 0.9 : 0.08,
    clearcoatRoughness: 0.14,
  });
  const coupeMesh = new THREE.Mesh(coupeGeo, coupeMat);
  coupeMesh.castShadow = true;
  coupeMesh.receiveShadow = true;
  vesselGroup.add(coupeMesh);

  // Thin brushed gold rim collar (contrast >= 0.25 roughness vs matte/gelato)
  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xe3bd6b,
    metalness: 0.94,
    roughness: 0.16,
    clearcoat: 0.3,
  });
  const rimGeo = new THREE.TorusGeometry(0.685, 0.022, 12, 48);
  rimGeo.rotateX(Math.PI / 2);
  const rimMesh = new THREE.Mesh(rimGeo, goldMat);
  rimMesh.position.y = 0.465;
  vesselGroup.add(rimMesh);

  // Three sculpted gelato scoops in a trefoil
  const scoopOffsets: [number, number, number][] = [
    [-0.24, 0.43, 0.15],
    [0.24, 0.44, 0.14],
    [0.0, 0.46, -0.24],
  ];

  for (let s = 0; s < 3; s++) {
    const scoopGeo = createSculptedScoopGeometry(0.295, flavourIndex * 3 + s);
    const scoopMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(flavour.scoopColors[s]),
      bumpMap: textures.gelatoBump,
      bumpScale: 0.025,
      roughness: 0.62,
      metalness: 0.0,
    });
    const scoopMesh = new THREE.Mesh(scoopGeo, scoopMat);
    scoopMesh.position.set(...scoopOffsets[s]);
    scoopMesh.castShadow = true;
    scoopMesh.receiveShadow = true;
    scoopsGroup.add(scoopMesh);
  }

  const toppingsGroup = buildFlavourToppings(flavour, scoopOffsets, goldMat);

  root.add(vesselGroup);
  root.add(scoopsGroup);
  root.add(toppingsGroup);

  return {
    root,
    vesselGroup,
    scoopsGroup,
    toppingsGroup,
    flavourIndex,
  };
}

export function buildTableProps(textures: StudioTextures): THREE.Group {
  const group = new THREE.Group();
  group.name = 'table-props';

  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2bc66,
    metalness: 0.94,
    roughness: 0.16,
    clearcoat: 0.25,
  });

  // 1. Composite Waffle Cone on left flank
  const coneGroup = new THREE.Group();
  const coneGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.28, 0.95),
      new THREE.Vector2(0.31, 0.98),
      new THREE.Vector2(0.26, 0.96),
      new THREE.Vector2(0.02, 0.08),
    ],
    28,
  );
  const coneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.waffleAlbedo,
    bumpMap: textures.waffleBump,
    bumpScale: 0.022,
    roughness: 0.78,
  });
  const coneMesh = new THREE.Mesh(coneGeo, coneMat);
  coneMesh.rotation.set(Math.PI / 2 - 0.16, 0, -0.35);
  coneMesh.position.y = 0.22;
  coneMesh.castShadow = true;
  coneGroup.add(coneMesh);

  // Brass cone rest cradle (flush on table y=0)
  const cradleRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.024, 12, 32), goldMat);
  cradleRing.rotation.x = Math.PI / 2;
  cradleRing.position.set(0.08, 0.024, 0.12);
  coneGroup.add(cradleRing);

  const coneShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.65, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    }),
  );
  coneShadow.position.y = 0.015;
  coneGroup.add(coneShadow);
  coneGroup.position.set(-3.65, 0, 0.9);
  group.add(coneGroup);

  const spoonBowlMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2bc66,
    metalness: 0.94,
    roughness: 0.16,
    clearcoat: 0.25,
    side: THREE.DoubleSide,
  });

  // 2. Two composite gold tasting spoons flanking front corners
  function makeSpoon(side: -1 | 1): THREE.Group {
    const spoon = new THREE.Group();
    const handleShape = new THREE.Shape();
    handleShape.moveTo(-0.025, 0);
    handleShape.lineTo(0.025, 0);
    handleShape.lineTo(0.042, 0.95);
    handleShape.lineTo(-0.042, 0.95);
    handleShape.closePath();

    const handleGeo = new THREE.ExtrudeGeometry(handleShape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    });
    handleGeo.rotateX(-Math.PI / 2);
    const handleMesh = new THREE.Mesh(handleGeo, goldMat);
    handleMesh.position.y = 0.032;
    handleMesh.rotation.x = 0.05;
    handleMesh.castShadow = true;
    spoon.add(handleMesh);

    const bowlGeo = new THREE.SphereGeometry(0.18, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.52);
    const bowlMesh = new THREE.Mesh(bowlGeo, spoonBowlMat);
    bowlMesh.scale.set(0.85, 0.36, 1.32);
    bowlMesh.rotation.x = Math.PI;
    bowlMesh.position.set(0, 0.092, -1.09);
    bowlMesh.castShadow = true;
    spoon.add(bowlMesh);

    const sShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.55, 20).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        map: textures.contactShadow,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
    );
    sShadow.position.set(0, 0.015, -0.55);
    spoon.add(sShadow);

    spoon.position.set(side * 2.25, 0, 3.05);
    spoon.rotation.y = side * -0.55;
    return spoon;
  }

  group.add(makeSpoon(-1));
  group.add(makeSpoon(1));

  // 3. Blueberries & mint garnish on right flank
  const garnishGroup = new THREE.Group();
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x263268, roughness: 0.35 });
  const mintMat = new THREE.MeshStandardMaterial({ color: 0x3b8f42, roughness: 0.55 });
  for (let i = 0; i < 3; i++) {
    const bb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), blueMat);
    bb.position.set(Math.cos(i * 2.1) * 0.18, 0.11, Math.sin(i * 2.1) * 0.18);
    bb.castShadow = true;
    garnishGroup.add(bb);
  }
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.quadraticCurveTo(0.14, 0.16, 0, 0.34);
  leafShape.quadraticCurveTo(-0.14, 0.16, 0, 0);
  const leafGeo = new THREE.ExtrudeGeometry(leafShape, {
    depth: 0.015,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
  });
  leafGeo.rotateX(-Math.PI / 2);
  for (let l = 0; l < 2; l++) {
    const leaf = new THREE.Mesh(leafGeo, mintMat);
    leaf.position.set(0.12, 0.04, -0.06);
    leaf.rotation.set(-0.2, l === 0 ? 0.5 : -0.4, 0.1);
    garnishGroup.add(leaf);
  }
  garnishGroup.position.set(3.55, 0, 1.15);
  group.add(garnishGroup);

  return group;
}
