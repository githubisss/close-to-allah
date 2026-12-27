import * as THREE from 'three';
import { ProceduralTextureSet } from './proceduralTextures';

export interface BridgeSegment {
  group: THREE.Group;
  orb: THREE.Mesh;
  ribbons: THREE.Mesh[];
  index: number;
  laneX: number;
  topY: number;
  zCenter: number;
  collected: boolean;
}

export interface IslandProp {
  group: THREE.Group;
  zPos: number;
}

export interface FirstPersonRig {
  root: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
}

export interface LotusProp {
  group: THREE.Group;
  baseY: number;
  phase: number;
  zPos: number;
}

export interface BridgeWorldHandle {
  bridgeSegments: BridgeSegment[];
  islands: IslandProp[];
  lotuses: LotusProp[];
  waterMesh: THREE.Mesh;
  waterfallMats: THREE.MeshBasicMaterial[];
  skyDome: THREE.Mesh;
  skyMat: THREE.MeshBasicMaterial;
  sunSprite: THREE.Sprite;
  hemiLight: THREE.HemisphereLight;
  sunLight: THREE.DirectionalLight;
  fog: THREE.FogExp2;
  petals: THREE.Points;
  fpRig: FirstPersonRig;
  sparklePoints: THREE.Points;
  sparkleVelocities: Float32Array;
  sparkleAges: Float32Array;
  triggerSparkleBurst: (worldPos: THREE.Vector3) => void;
  applyTheme: (isDark: boolean) => void;
  dispose: () => void;
}

export const SEGMENT_STEP_Z = 5.4;
export const BRIDGE_LENGTH = 4.15;
export const BRIDGE_WIDTH = 2.7;
export const LANE_OFFSETS = [-1.45, 0, 1.45];

function buildSakuraTree(
  trunkMat: THREE.MeshStandardMaterial,
  blossomMats: THREE.MeshStandardMaterial[],
  scale = 1
): THREE.Group {
  const tree = new THREE.Group();

  // Primary tapering trunk
  const trunkGeo = new THREE.CylinderGeometry(0.14 * scale, 0.28 * scale, 2.3 * scale, 7);
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 1.15 * scale;
  trunk.castShadow = true;
  tree.add(trunk);

  // Two spreading branches
  const branchGeo = new THREE.CylinderGeometry(0.08 * scale, 0.13 * scale, 1.3 * scale, 6);
  const leftB = new THREE.Mesh(branchGeo, trunkMat);
  leftB.position.set(-0.42 * scale, 1.85 * scale, 0.1 * scale);
  leftB.rotation.z = 0.62;
  tree.add(leftB);

  const rightB = new THREE.Mesh(branchGeo, trunkMat);
  rightB.position.set(0.45 * scale, 1.9 * scale, -0.1 * scale);
  rightB.rotation.z = -0.55;
  tree.add(rightB);

  // Layered fluffy blossom puffs
  const puffOffsets: Array<[number, number, number, number]> = [
    [0, 2.55, 0, 1.25],
    [-0.95, 2.25, 0.35, 0.88],
    [0.95, 2.35, -0.25, 0.92],
    [0.2, 2.85, 0.65, 0.82],
    [-0.3, 2.75, -0.7, 0.78],
  ];

  puffOffsets.forEach(([x, y, z, r], idx) => {
    const geo = new THREE.IcosahedronGeometry(r * scale, 1);
    const puff = new THREE.Mesh(geo, blossomMats[idx % blossomMats.length]);
    puff.position.set(x * scale, y * scale, z * scale);
    puff.scale.set(1.18, 0.84, 1.05);
    puff.castShadow = true;
    puff.receiveShadow = true;
    tree.add(puff);
  });

  return tree;
}

function buildLotusFlower(
  padMat: THREE.MeshStandardMaterial,
  petalMat: THREE.MeshStandardMaterial,
  centerMat: THREE.MeshStandardMaterial,
  scale = 1
): THREE.Group {
  const lotus = new THREE.Group();

  const padGeo = new THREE.CylinderGeometry(1.15 * scale, 1.15 * scale, 0.08 * scale, 14, 1, false, 0.25, Math.PI * 1.85);
  const pad = new THREE.Mesh(padGeo, padMat);
  pad.position.y = 0.03 * scale;
  lotus.add(pad);

  // Outer ring of curved lotus petals
  const petalGeo = new THREE.ConeGeometry(0.28 * scale, 0.72 * scale, 5);
  petalGeo.scale(1, 1, 0.32);
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    const petal = new THREE.Mesh(petalGeo, petalMat);
    petal.position.set(Math.cos(angle) * 0.4 * scale, 0.22 * scale, Math.sin(angle) * 0.4 * scale);
    petal.rotation.order = 'YXZ';
    petal.rotation.y = -angle + Math.PI / 2;
    petal.rotation.x = 1.08;
    lotus.add(petal);
  }

  // Inner smaller petals
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * Math.PI * 2 + 0.3;
    const petal = new THREE.Mesh(petalGeo, petalMat);
    petal.scale.setScalar(0.68);
    petal.position.set(Math.cos(angle) * 0.22 * scale, 0.32 * scale, Math.sin(angle) * 0.22 * scale);
    petal.rotation.order = 'YXZ';
    petal.rotation.y = -angle + Math.PI / 2;
    petal.rotation.x = 0.7;
    lotus.add(petal);
  }

  // Golden stamen center
  const centerGeo = new THREE.SphereGeometry(0.18 * scale, 8, 8);
  const core = new THREE.Mesh(centerGeo, centerMat);
  core.position.y = 0.25 * scale;
  lotus.add(core);

  return lotus;
}

function buildBridgeSegment(
  index: number,
  woodMat: THREE.MeshStandardMaterial,
  beamMat: THREE.MeshStandardMaterial,
  ropeMat: THREE.MeshStandardMaterial,
  brassMat: THREE.MeshStandardMaterial,
  ribbonMat: THREE.MeshStandardMaterial,
  orbMat: THREE.MeshStandardMaterial
): BridgeSegment {
  const group = new THREE.Group();

  // Deck plank platform (subtle chamfer feel via layered beams)
  const deckGeo = new THREE.BoxGeometry(BRIDGE_WIDTH, 0.24, BRIDGE_LENGTH);
  const deck = new THREE.Mesh(deckGeo, woodMat);
  deck.position.y = -0.12;
  deck.receiveShadow = true;
  deck.castShadow = true;
  group.add(deck);

  // Twin side curb rails
  const curbGeo = new THREE.BoxGeometry(0.16, 0.14, BRIDGE_LENGTH + 0.08);
  [-1, 1].forEach((side) => {
    const curb = new THREE.Mesh(curbGeo, beamMat);
    curb.position.set(side * (BRIDGE_WIDTH / 2 - 0.08), 0.05, 0);
    curb.castShadow = true;
    curb.receiveShadow = true;
    group.add(curb);
  });

  // Underside longitudinal support beams
  const beamGeo = new THREE.BoxGeometry(0.2, 0.26, BRIDGE_LENGTH + 0.15);
  [-0.85, 0.85].forEach((bx) => {
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(bx, -0.34, 0);
    group.add(beam);
  });

  // 4 Rope posts + brass finial caps + hanging prayer ribbons on front posts
  const postGeo = new THREE.CylinderGeometry(0.085, 0.105, 1.32, 8);
  const capGeo = new THREE.SphereGeometry(0.115, 10, 8);
  const ribbons: THREE.Mesh[] = [];
  const halfW = BRIDGE_WIDTH / 2 - 0.05;
  const halfL = BRIDGE_LENGTH / 2 - 0.16;

  [-1, 1].forEach((side) => {
    [-1, 1].forEach((end) => {
      const post = new THREE.Mesh(postGeo, beamMat);
      post.position.set(side * halfW, 0.56, end * halfL);
      post.castShadow = true;
      group.add(post);

      const cap = new THREE.Mesh(capGeo, brassMat);
      cap.position.set(side * halfW, 1.24, end * halfL);
      cap.scale.set(1, 0.82, 1);
      group.add(cap);
    });

    // Sagging hemp rope connecting front & back post via TubeGeometry
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * halfW, 1.02, -halfL),
      new THREE.Vector3(side * halfW, 0.72, 0),
      new THREE.Vector3(side * halfW, 1.02, halfL),
    ]);
    const ropeGeo = new THREE.TubeGeometry(curve, 12, 0.036, 6, false);
    const rope = new THREE.Mesh(ropeGeo, ropeMat);
    group.add(rope);

    // Lower secondary safety rope
    const lowerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * halfW, 0.55, -halfL),
      new THREE.Vector3(side * halfW, 0.36, 0),
      new THREE.Vector3(side * halfW, 0.55, halfL),
    ]);
    const lowerRopeGeo = new THREE.TubeGeometry(lowerCurve, 10, 0.025, 6, false);
    const lowerRope = new THREE.Mesh(lowerRopeGeo, ropeMat);
    group.add(lowerRope);

    // Graceful red-gold fluttering wind ribbon on the leading posts
    if (index % 2 === 0 || side === 1) {
      const rGeo = new THREE.BoxGeometry(0.06, 0.42, 0.015);
      rGeo.translate(0, -0.2, 0);
      const ribbon = new THREE.Mesh(rGeo, ribbonMat);
      ribbon.position.set(side * (halfW + 0.08), 1.04, -halfL);
      ribbon.rotation.z = side * 0.45;
      group.add(ribbon);
      ribbons.push(ribbon);
    }
  });

  // Glowing golden remembrance orb hovering gently above the center of each bridge
  const orbGeo = new THREE.OctahedronGeometry(0.22, 1);
  const orb = new THREE.Mesh(orbGeo, orbMat);
  orb.position.set(0, 0.72, 0);
  group.add(orb);

  return {
    group,
    orb,
    ribbons,
    index,
    laneX: 0,
    topY: 0,
    zCenter: -index * SEGMENT_STEP_Z,
    collected: false,
  };
}

function buildFirstPersonRig(): FirstPersonRig {
  const root = new THREE.Group();

  const sleeveMat = new THREE.MeshStandardMaterial({ color: '#242e3b', roughness: 0.85, metalness: 0.05 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: '#d98836', roughness: 0.55, metalness: 0.05 });
  const cuffMat = new THREE.MeshStandardMaterial({ color: '#1b222c', roughness: 0.72, metalness: 0.1 });
  const shoeWhiteMat = new THREE.MeshStandardMaterial({ color: '#f4f2ee', roughness: 0.5, metalness: 0.05 });
  const shoeAccentMat = new THREE.MeshStandardMaterial({ color: '#1c7e65', roughness: 0.45, metalness: 0.12 });
  const soleMat = new THREE.MeshStandardMaterial({ color: '#1e282d', roughness: 0.85, metalness: 0.05 });

  const buildArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.078, 0.44, 10), sleeveMat);
    forearm.rotation.x = Math.PI * 0.42;
    forearm.rotation.z = side * 0.25;
    arm.add(forearm);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.055, 10), cuffMat);
    cuff.position.set(-side * 0.05, 0.05, -0.2);
    cuff.rotation.x = Math.PI * 0.42;
    arm.add(cuff);

    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.07, 0.13), gloveMat);
    palm.position.set(-side * 0.075, 0.075, -0.29);
    palm.rotation.y = side * 0.22;
    arm.add(palm);

    // Thumb & curled fingers silhouette
    const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.036, 0.072), gloveMat);
    thumb.position.set(-side * 0.135, 0.085, -0.27);
    thumb.rotation.y = side * 0.5;
    arm.add(thumb);

    const backPanel = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.025, 0.08), cuffMat);
    backPanel.position.set(-side * 0.075, 0.112, -0.27);
    arm.add(backPanel);

    arm.position.set(side * 0.5, -0.34, -0.45);
    return arm;
  };

  const buildLeg = (side: -1 | 1): THREE.Group => {
    const leg = new THREE.Group();
    // Thigh/calf angled forward-down like Subway Surfers jump cam
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.098, 0.52, 10), sleeveMat);
    shin.rotation.x = -0.55;
    shin.position.set(0, -0.14, -0.12);
    leg.add(shin);

    // Crisp white sneaker
    const shoeGroup = new THREE.Group();
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.105, 0.28), shoeWhiteMat);
    upper.position.set(0, 0.02, -0.05);
    shoeGroup.add(upper);

    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.076, 10, 8), shoeWhiteMat);
    toe.scale.set(0.98, 0.72, 1.15);
    toe.position.set(0, 0.015, -0.18);
    shoeGroup.add(toe);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 0.34), soleMat);
    sole.position.set(0, -0.04, -0.07);
    shoeGroup.add(sole);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.156, 0.035, 0.16), shoeAccentMat);
    stripe.position.set(0, 0.015, -0.04);
    shoeGroup.add(stripe);

    shoeGroup.position.set(0, -0.34, -0.28);
    shoeGroup.rotation.x = 0.28;
    leg.add(shoeGroup);

    leg.position.set(side * 0.22, -0.34, -0.52);
    return leg;
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  root.add(leftArm, rightArm, leftLeg, rightLeg);

  return { root, leftArm, rightArm, leftLeg, rightLeg };
}

function buildIslandWithWaterfall(
  side: -1 | 1,
  rockMat: THREE.MeshStandardMaterial,
  mossMat: THREE.MeshStandardMaterial,
  trunkMat: THREE.MeshStandardMaterial,
  blossomMats: THREE.MeshStandardMaterial[],
  emeraldFoliageMat: THREE.MeshStandardMaterial,
  waterfallMat: THREE.MeshBasicMaterial,
  hasWaterfall: boolean
): THREE.Group {
  const island = new THREE.Group();
  const baseRadius = hasWaterfall ? 5.2 : 3.2;
  const cliffH = hasWaterfall ? 9.5 : 2.6;

  // Sculpted rock column
  const rockGeo = new THREE.CylinderGeometry(baseRadius * 0.85, baseRadius * 1.1, cliffH, 8);
  const rock = new THREE.Mesh(rockGeo, rockMat);
  rock.position.y = cliffH * 0.5 - 3.6;
  rock.receiveShadow = true;
  island.add(rock);

  // Mossy lush cap
  const capGeo = new THREE.CylinderGeometry(baseRadius * 0.9, baseRadius * 0.88, 0.65, 8);
  const cap = new THREE.Mesh(capGeo, mossMat);
  cap.position.y = cliffH - 3.45;
  cap.receiveShadow = true;
  island.add(cap);

  // Cherry-blossom tree sitting cleanly flush on mossy cap
  const topY = cliffH - 3.15;
  const treeScale = hasWaterfall ? 1.5 : 1.15;
  const tree = buildSakuraTree(trunkMat, blossomMats, treeScale);
  tree.position.set(side * -0.4, topY, 0.3);
  island.add(tree);

  // Smaller lush emerald shrubs
  for (let i = 0; i < 3; i += 1) {
    const shrub = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62 + i * 0.14, 1), emeraldFoliageMat);
    shrub.position.set((i - 1) * 1.15, topY + 0.35, -0.8 + i * 0.5);
    shrub.scale.set(1.2, 0.72, 1.1);
    island.add(shrub);
  }

  // Animated cascading waterfall strip falling into turquoise river
  if (hasWaterfall) {
    const wfGeo = new THREE.PlaneGeometry(2.15, cliffH + 0.4);
    const wf = new THREE.Mesh(wfGeo, waterfallMat);
    wf.position.set(side * -(baseRadius * 0.92), cliffH * 0.5 - 3.6, 0.6);
    wf.rotation.y = side === -1 ? Math.PI * 0.42 : -Math.PI * 0.42;
    island.add(wf);

    // Foaming splash mist ring at river base
    const foamGeo = new THREE.CylinderGeometry(1.5, 2.2, 0.35, 10);
    const foam = new THREE.Mesh(foamGeo, new THREE.MeshBasicMaterial({
      color: '#eafcff',
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    }));
    foam.position.set(side * -(baseRadius * 0.98), -3.45, 0.6);
    island.add(foam);
  }

  return island;
}

export function buildBridgeWorld(
  scene: THREE.Scene,
  textures: ProceduralTextureSet,
  initialIsDark: boolean
): BridgeWorldHandle {
  // Horizon-matched atmospheric fog
  const fog = new THREE.FogExp2(initialIsDark ? '#2a334f' : '#e4b3c5', 0.0115);
  scene.fog = fog;

  // Sky Dome
  const skyGeo = new THREE.SphereGeometry(185, 32, 24);
  const skyMat = new THREE.MeshBasicMaterial({
    map: initialIsDark ? textures.skyNight : textures.skyDay,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyDome);

  // Luminous horizon Sun / Moon Halo Sprite
  const sunMat = new THREE.SpriteMaterial({
    map: textures.sunGlow,
    transparent: true,
    depthWrite: false,
    fog: false,
    opacity: initialIsDark ? 0.55 : 0.95,
  });
  const sunSprite = new THREE.Sprite(sunMat);
  sunSprite.position.set(0, 22, -135);
  sunSprite.scale.set(58, 58, 1);
  scene.add(sunSprite);

  // Warm / cool outdoor lighting rig
  const hemiLight = new THREE.HemisphereLight(
    initialIsDark ? '#8ba2d8' : '#ffd5e0',
    initialIsDark ? '#1a424c' : '#2e98aa',
    initialIsDark ? 0.95 : 1.15
  );
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(
    initialIsDark ? '#c5d6ff' : '#ffe3bd',
    initialIsDark ? 1.25 : 2.1
  );
  sunLight.position.set(6, 28, -32);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 90;
  sunLight.shadow.camera.left = -20;
  sunLight.shadow.camera.right = 20;
  sunLight.shadow.camera.top = 20;
  sunLight.shadow.camera.bottom = -20;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.02;
  scene.add(sunLight);

  // Shared PBR Materials
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodAlbedo,
    roughnessMap: textures.woodRoughness,
    roughness: 0.78,
    metalness: 0.04,
  });
  const beamMat = new THREE.MeshStandardMaterial({
    color: '#8d532a',
    roughness: 0.85,
    metalness: 0.05,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    color: '#dbc395',
    roughness: 0.92,
    metalness: 0.0,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#e5bd67',
    roughness: 0.25,
    metalness: 0.86,
  });
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: '#d94857',
    roughness: 0.72,
    metalness: 0.05,
  });
  const orbMat = new THREE.MeshStandardMaterial({
    color: '#ffe285',
    emissive: '#f5b73d',
    emissiveIntensity: 0.9,
    roughness: 0.22,
    metalness: 0.78,
  });

  // Shimmering Turquoise River Surface
  const waterGeo = new THREE.PlaneGeometry(240, 280, 1, 1);
  const waterMat = new THREE.MeshStandardMaterial({
    map: textures.waterMap,
    color: initialIsDark ? '#1e6e85' : '#4ec2d1',
    roughness: 0.22,
    metalness: 0.18,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(0, -3.55, -80);
  waterMesh.receiveShadow = true;
  scene.add(waterMesh);

  // Endless Bridge Segment Pool (16 segments extending forward into the sunset)
  const bridgeSegments: BridgeSegment[] = [];
  for (let i = 0; i < 16; i += 1) {
    const seg = buildBridgeSegment(
      i,
      woodMat,
      beamMat,
      ropeMat,
      brassMat,
      ribbonMat,
      orbMat
    );
    const laneIdx = i === 0 ? 1 : (i * 2 + (i % 3)) % 3;
    const laneX = i <= 1 ? 0 : LANE_OFFSETS[laneIdx] * 0.72;
    const topY = i <= 1 ? 0 : Math.sin(i * 0.75) * 0.28;
    seg.laneX = laneX;
    seg.topY = topY;
    seg.zCenter = -i * SEGMENT_STEP_Z;
    seg.group.position.set(laneX, topY, seg.zCenter);
    if (i === 0) {
      seg.orb.visible = false;
      seg.collected = true;
    }
    scene.add(seg.group);
    bridgeSegments.push(seg);
  }

  // Flanking Lush Waterfall Cliffs & Sakura Blossom Islands
  const rockMat = new THREE.MeshStandardMaterial({ color: '#6b6782', roughness: 0.9, metalness: 0.04 });
  const mossMat = new THREE.MeshStandardMaterial({ color: '#69a64d', roughness: 0.88, metalness: 0.02 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#6d4736', roughness: 0.92, metalness: 0.02 });
  const blossomMats = [
    new THREE.MeshStandardMaterial({ color: '#e88ca7', roughness: 0.82, metalness: 0.0 }),
    new THREE.MeshStandardMaterial({ color: '#c45b7f', roughness: 0.84, metalness: 0.0 }),
    new THREE.MeshStandardMaterial({ color: '#f2b1c2', roughness: 0.8, metalness: 0.0 }),
  ];
  const emeraldFoliageMat = new THREE.MeshStandardMaterial({ color: '#589c4a', roughness: 0.85, metalness: 0.0 });
  const waterfallMat = new THREE.MeshBasicMaterial({
    map: textures.waterfallMap,
    transparent: true,
    opacity: 0.82,
    side: THREE.DoubleSide,
  });

  const islands: IslandProp[] = [];
  for (let i = 0; i < 14; i += 1) {
    const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
    const hasWaterfall = i % 3 === 0;
    const island = buildIslandWithWaterfall(
      side,
      rockMat,
      mossMat,
      trunkMat,
      blossomMats,
      emeraldFoliageMat,
      waterfallMat,
      hasWaterfall
    );
    const zPos = -i * 9.5 - 4;
    const xDist = hasWaterfall ? 11.5 + (i % 3) * 2.2 : 6.4 + (i % 3) * 2.4;
    island.position.set(side * xDist, 0, zPos);
    island.rotation.y = (i * 1.1) % (Math.PI * 2);
    scene.add(island);
    islands.push({ group: island, zPos });
  }

  // Floating Pink Lotus Flowers along the turquoise river
  const padMat = new THREE.MeshStandardMaterial({ color: '#5fa85d', roughness: 0.72, metalness: 0.02 });
  const lotusPetalMat = new THREE.MeshStandardMaterial({ color: '#f7a6bb', roughness: 0.55, metalness: 0.04 });
  const lotusCenterMat = new THREE.MeshStandardMaterial({ color: '#f8cc4f', roughness: 0.45, metalness: 0.25 });

  const lotuses: LotusProp[] = [];
  for (let i = 0; i < 20; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const scale = 0.65 + (i % 4) * 0.22;
    const lotus = buildLotusFlower(padMat, lotusPetalMat, lotusCenterMat, scale);
    const xPos = side * (2.6 + ((i * 3.1) % 7.5));
    const zPos = -i * 4.8 - 2;
    lotus.position.set(xPos, -3.52, zPos);
    lotus.rotation.y = (i * 0.9) % (Math.PI * 2);
    scene.add(lotus);
    lotuses.push({ group: lotus, baseY: -3.52, phase: i * 0.7, zPos });
  }

  // Gentle Floating Sakura Petals & Sun Motes
  const petalCount = 140;
  const petalPositions = new Float32Array(petalCount * 3);
  for (let i = 0; i < petalCount; i += 1) {
    petalPositions[i * 3] = (Math.random() - 0.5) * 26;
    petalPositions[i * 3 + 1] = Math.random() * 11 - 2.5;
    petalPositions[i * 3 + 2] = -Math.random() * 68;
  }
  const petalGeo = new THREE.BufferGeometry();
  petalGeo.setAttribute('position', new THREE.BufferAttribute(petalPositions, 3));
  const petalPointMat = new THREE.PointsMaterial({
    map: textures.petalMap,
    size: 0.42,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const petals = new THREE.Points(petalGeo, petalPointMat);
  scene.add(petals);

  // Golden Sparkle Burst Pool (fires when leaping to a new bridge!)
  const sparkleCount = 28;
  const sparklePositions = new Float32Array(sparkleCount * 3);
  const sparkleVelocities = new Float32Array(sparkleCount * 3);
  const sparkleAges = new Float32Array(sparkleCount);
  for (let i = 0; i < sparkleCount; i += 1) {
    sparklePositions[i * 3 + 1] = -100;
    sparkleAges[i] = 99;
  }
  const sparkleGeo = new THREE.BufferGeometry();
  sparkleGeo.setAttribute('position', new THREE.BufferAttribute(sparklePositions, 3));
  const sparkleMat = new THREE.PointsMaterial({
    color: '#ffe078',
    size: 0.34,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sparklePoints = new THREE.Points(sparkleGeo, sparkleMat);
  sparklePoints.frustumCulled = false;
  scene.add(sparklePoints);

  const triggerSparkleBurst = (worldPos: THREE.Vector3) => {
    const pos = sparkleGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < sparkleCount; i += 1) {
      pos.setXYZ(i, worldPos.x, worldPos.y + 0.5, worldPos.z);
      const angle = (i / sparkleCount) * Math.PI * 2 + Math.random() * 0.4;
      const speed = 1.6 + Math.random() * 2.8;
      sparkleVelocities[i * 3] = Math.cos(angle) * speed;
      sparkleVelocities[i * 3 + 1] = 2.1 + Math.random() * 2.6;
      sparkleVelocities[i * 3 + 2] = Math.sin(angle) * speed * 0.7;
      sparkleAges[i] = 0;
    }
    pos.needsUpdate = true;
  };

  // First-person animated arms & sneakers rig
  const fpRig = buildFirstPersonRig();

  const applyTheme = (isDark: boolean) => {
    skyMat.map = isDark ? textures.skyNight : textures.skyDay;
    skyMat.needsUpdate = true;
    fog.color.set(isDark ? '#2a334f' : '#e4b3c5');
    fog.density = isDark ? 0.0135 : 0.0115;
    sunMat.opacity = isDark ? 0.58 : 0.95;
    hemiLight.color.set(isDark ? '#8ba2d8' : '#ffd5e0');
    hemiLight.groundColor.set(isDark ? '#1a424c' : '#2e98aa');
    hemiLight.intensity = isDark ? 0.95 : 1.15;
    sunLight.color.set(isDark ? '#c5d6ff' : '#ffe3bd');
    sunLight.intensity = isDark ? 1.25 : 2.1;
    waterMat.color.set(isDark ? '#1e6e85' : '#4ec2d1');
  };

  const dispose = () => {
    scene.traverse((obj) => {
      if ((obj as THREE.Mesh).geometry) {
        (obj as THREE.Mesh).geometry.dispose();
      }
      const mat = (obj as THREE.Mesh).material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => m.dispose());
      } else if (mat) {
        mat.dispose();
      }
    });
  };

  return {
    bridgeSegments,
    islands,
    lotuses,
    waterMesh,
    waterfallMats: [waterfallMat],
    skyDome,
    skyMat,
    sunSprite,
    hemiLight,
    sunLight,
    fog,
    petals,
    fpRig,
    sparklePoints,
    sparkleVelocities,
    sparkleAges,
    triggerSparkleBurst,
    applyTheme,
    dispose,
  };
}
