import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

export type LowPolyCharacterId =
  | 'loki-timeline'
  | 'mobius-timeline'
  | 'he-who-remains-timeline'
  | 'sylvie-timeline'
  | 'ravonna-timeline'
  | 'loki-theater'
  | 'mobius-theater';

interface TvaLowPolyFigure3DProps {
  character: LowPolyCharacterId;
  width: number;
  height: number;
  celebrating?: boolean;
  seated?: boolean;
  walking?: boolean;
  /** +1 facing right, -1 facing left when walking */
  facingDir?: 1 | -1;
  /** Dramatic Season 2 finale ascent / throne conjuring animation */
  conjuring?: boolean;
  isWatching?: boolean;
  pulseKey?: number;
  ariaLabel: string;
}

function makeFlatMat(
  color: number,
  options?: { roughness?: number; metalness?: number; emissive?: number; emissiveIntensity?: number }
) {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: true,
    roughness: options?.roughness ?? 0.62,
    metalness: options?.metalness ?? 0.08,
    emissive: options?.emissive ?? 0x000000,
    emissiveIntensity: options?.emissiveIntensity ?? 0,
  });
}

function addLowPolyEyes(head: THREE.Group, eyeY = 0.02, eyeZ = 0.56, spread = 0.21, eyeColor = 0x16241d) {
  const eyeMat = new THREE.MeshBasicMaterial({ color: eyeColor });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), eyeMat);
    eye.position.set(side * spread, eyeY, eyeZ);
    eye.scale.set(1, 1.15, 0.55);
    head.add(eye);

    const glint = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.036, 0.02), glintMat);
    glint.position.set(side * spread + side * 0.025, eyeY + 0.035, eyeZ + 0.042);
    head.add(glint);
  }
}

function buildLowPolyHorns(goldMat: THREE.Material, scale = 1): THREE.Group {
  const horns = new THREE.Group();
  // Crisp angular headband
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.09, 6, 1, true, -Math.PI * 0.45, Math.PI * 0.9), goldMat);
  band.position.set(0, 0.28, 0.08);
  horns.add(band);

  for (const side of [-1, 1]) {
    const lower = new THREE.Mesh(new THREE.ConeGeometry(0.11 * scale, 0.52 * scale, 5), goldMat);
    lower.position.set(side * 0.26, 0.54, 0.46);
    lower.rotation.set(0.2, 0, side * -0.32);
    horns.add(lower);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.072 * scale, 0.42 * scale, 4), goldMat);
    tip.position.set(side * 0.44, 0.88, 0.34);
    tip.rotation.set(-0.35, 0, side * -0.52);
    horns.add(tip);
  }
  return horns;
}

function buildLowPolyLokiHair(hairMat: THREE.Material): THREE.Group {
  const hair = new THREE.Group();
  const top = new THREE.Mesh(new THREE.DodecahedronGeometry(0.64, 0), hairMat);
  top.position.set(0, 0.22, -0.06);
  top.scale.set(1.02, 0.92, 1.05);
  hair.add(top);

  // Sharp swept-back shards
  for (let i = -2; i <= 2; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.56, 4), hairMat);
    spike.position.set(i * 0.19, 0.56 - Math.abs(i) * 0.05, -0.14);
    spike.rotation.set(-0.92, 0, i * -0.18);
    hair.add(spike);
  }

  for (const side of [-1, 1]) {
    const sideShard = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.58, 0.28), hairMat);
    sideShard.position.set(side * 0.56, -0.06, -0.02);
    sideShard.rotation.z = side * 0.14;
    hair.add(sideShard);
  }
  return hair;
}

function buildLowPolyMobiusHair(hairMat: THREE.Material): THREE.Group {
  const hair = new THREE.Group();
  const top = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 0), hairMat);
  top.position.set(0, 0.22, -0.06);
  top.scale.set(1.02, 0.82, 1.02);
  hair.add(top);

  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.26, 0.52), hairMat);
  crest.position.set(0, 0.54, 0.14);
  crest.rotation.x = 0.22;
  hair.add(crest);

  for (const side of [-1, 1]) {
    const sideBlock = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.36, 0.42), hairMat);
    sideBlock.position.set(side * 0.52, 0.16, 0.02);
    hair.add(sideBlock);
  }
  return hair;
}

function buildLokiThrone(goldMat: THREE.Material, haloColor = 0x3ed486, stoneColor = 0x14261d): {
  throne: THREE.Group;
  halo: THREE.Mesh;
} {
  const throne = new THREE.Group();
  const stoneMat = makeFlatMat(stoneColor, { roughness: 0.58, metalness: 0.28 });
  const darkSeatMat = makeFlatMat(0x0d1412, { roughness: 0.52, metalness: 0.35 });

  // Stepped hexagonal throne dais
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.08, 0.18, 6), stoneMat);
  dais.position.set(0, -1.18, 0.04);
  throne.add(dais);

  // Seat block
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.42, 0.86), darkSeatMat);
  seat.position.set(0, -0.88, -0.02);
  throne.add(seat);

  // Gold seat trim bar
  const seatTrim = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.06, 0.9), goldMat);
  seatTrim.position.set(0, -0.66, -0.02);
  throne.add(seatTrim);

  // Tall angular backrest (God of Stories cathedral silhouette)
  const backMain = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.72, 0.2), stoneMat);
  backMain.position.set(0, 0.18, -0.38);
  throne.add(backMain);

  // Pointed crown crest on top of the throne
  const crest = new THREE.Mesh(new THREE.ConeGeometry(0.58, 0.68, 4), goldMat);
  crest.position.set(0, 1.32, -0.38);
  crest.rotation.y = Math.PI / 4;
  crest.scale.set(1.0, 1.0, 0.35);
  throne.add(crest);

  // Vertical gold side pillars flanking backrest
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.88, 0.26), goldMat);
    pillar.position.set(side * 0.58, 0.22, -0.34);
    throne.add(pillar);

    // Sculpted armrests
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.86), stoneMat);
    arm.position.set(side * 0.62, -0.36, 0.0);
    throne.add(arm);

    const armPost = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.16), goldMat);
    armPost.position.set(side * 0.62, -0.62, 0.32);
    throne.add(armPost);
  }

  // Radiant character-themed temporal halo ring behind the throne
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(1.22, 0.036, 6, 12),
    new THREE.MeshBasicMaterial({ color: haloColor, transparent: true, opacity: 0.78 })
  );
  halo.position.set(0, 0.25, -0.52);
  throne.add(halo);

  return { throne, halo };
}

function buildLowPolyCharacter(character: LowPolyCharacterId, seated = false): {
  root: THREE.Group;
  head: THREE.Group;
  waveArm?: THREE.Group;
  rightArmGroup?: THREE.Group;
  leftBoot?: THREE.Mesh;
  rightBoot?: THREE.Mesh;
  spark?: THREE.Mesh;
  halo?: THREE.Mesh;
} {
  const root = new THREE.Group();
  const head = new THREE.Group();

  const skinMat = makeFlatMat(0xf0c9ae, { roughness: 0.68 });
  const goldMat = makeFlatMat(0xf2b949, { roughness: 0.24, metalness: 0.88 });
  const orangeMat = makeFlatMat(0xef7835, { roughness: 0.42, emissive: 0x6b2805, emissiveIntensity: 0.25 });
  const bootMat = makeFlatMat(0x1b1715, { roughness: 0.55 });

  let halo: THREE.Mesh | undefined;
  const isTimelineChar = character.endsWith('-timeline');
  const isSeatedChar = isTimelineChar && seated;

  if (isSeatedChar) {
    const throneHaloColor =
      character === 'he-who-remains-timeline'
        ? 0xb87cff
        : character === 'ravonna-timeline'
        ? 0xef7835
        : character === 'mobius-timeline'
        ? 0xf2b949
        : 0x3ed486;
    const throneStoneColor =
      character === 'he-who-remains-timeline'
        ? 0x261533
        : character === 'ravonna-timeline'
        ? 0x2b1914
        : character === 'mobius-timeline'
        ? 0x2b2016
        : 0x14261d;
    const built = buildLokiThrone(goldMat, throneHaloColor, throneStoneColor);
    root.add(built.throne);
    halo = built.halo;
  } else {
    // Hexagonal faceted collector plinth
    const plinthColor =
      character === 'he-who-remains-timeline'
        ? 0x261533
        : character === 'ravonna-timeline'
        ? 0x241d18
        : character === 'mobius-theater' || character === 'mobius-timeline'
        ? 0x2a1f18
        : 0x13261d;
    const ringColor =
      character === 'he-who-remains-timeline'
        ? 0xb87cff
        : character === 'ravonna-timeline'
        ? 0xef7835
        : character === 'mobius-theater' || character === 'mobius-timeline'
        ? 0xf2b949
        : 0x3ed486;
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.86, 0.16, 6), makeFlatMat(plinthColor, { metalness: 0.25 }));
    plinth.position.y = -1.2;
    root.add(plinth);

    const edgeRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.76, 0.03, 4, 6),
      new THREE.MeshBasicMaterial({ color: ringColor })
    );
    edgeRing.rotation.x = Math.PI / 2;
    edgeRing.position.y = -1.12;
    root.add(edgeRing);
  }

  // Faceted geometric head (Icosahedron detail=1 with flatShading looks ultra crisp)
  const charSkinMat =
    character === 'he-who-remains-timeline'
      ? makeFlatMat(0x7c4f33, { roughness: 0.68 })
      : character === 'ravonna-timeline'
      ? makeFlatMat(0x9a6544, { roughness: 0.68 })
      : skinMat;
  const headMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 0), charSkinMat);
  headMesh.scale.set(1.04, 0.96, 0.96);
  head.add(headMesh);
  head.position.set(0, isSeatedChar ? 0.46 : 0.34, isSeatedChar ? 0.04 : 0);

  let waveArm: THREE.Group | undefined;
  let rightArmGroup: THREE.Group | undefined;
  let leftBoot: THREE.Mesh | undefined;
  let rightBoot: THREE.Mesh | undefined;
  let spark: THREE.Mesh | undefined;

  const isSeatedLoki = isSeatedChar;

  if (character === 'loki-timeline' || character === 'loki-theater') {
    const isTimeline = character === 'loki-timeline';
    const coatMat = makeFlatMat(isTimeline ? 0x1d7a4c : 0x8c7a62, { roughness: 0.62 });
    const capeMat = makeFlatMat(isTimeline ? 0x114f31 : 0x5f5140, { roughness: 0.72 });
    const hairMat = makeFlatMat(0x161419, { roughness: 0.38, metalness: 0.18 });

    // Angular 6-sided faceted coat torso
    const torsoY = isSeatedLoki ? -0.34 : -0.56;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.56, isSeatedLoki ? 0.72 : 0.92, 6), coatMat);
    torso.position.y = torsoY;
    root.add(torso);

    // Shoulder pads / crisp collar triangles
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.32, 0.18, 6), isTimeline ? goldMat : orangeMat);
    collar.position.set(0, isSeatedLoki ? -0.02 : -0.14, 0);
    root.add(collar);

    // Center trim bar
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, isSeatedLoki ? 0.68 : 0.86, 0.08),
      isTimeline ? goldMat : makeFlatMat(0x2eb872)
    );
    trim.position.set(0, torsoY, 0.44);
    root.add(trim);

    // Orange TVA badge
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.06), orangeMat);
    badge.position.set(0.24, isSeatedLoki ? -0.2 : -0.36, 0.42);
    root.add(badge);

    // Faceted cape (timeline)
    if (isTimeline && !isSeatedLoki) {
      const cape = new THREE.Mesh(new THREE.ConeGeometry(0.76, 1.24, 4), capeMat);
      cape.position.set(0, -0.64, -0.32);
      cape.scale.set(1.1, 1, 0.28);
      cape.rotation.x = 0.22;
      root.add(cape);
    }

    // Boots (seated forward on throne dais vs standing/walking)
    for (const side of [-1, 1]) {
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.36), bootMat);
      boot.position.set(side * 0.23, isSeatedLoki ? -0.94 : -1.04, isSeatedLoki ? 0.48 : 0.08);
      root.add(boot);
      if (side === -1) leftBoot = boot;
      else rightBoot = boot;
    }

    // Waving geometric left arm (or resting regally on throne armrest)
    if (isSeatedLoki) {
      for (const side of [-1, 1]) {
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.48, 5), coatMat);
        arm.position.set(side * 0.56, -0.22, 0.16);
        arm.rotation.set(-0.95, 0, side * 0.14);
        root.add(arm);

        const hand = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), skinMat);
        hand.position.set(side * 0.62, -0.22, 0.42);
        root.add(hand);

        // Twin emerald temporal thread crystals glowing in Loki's hands
        const orb = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.12, 0),
          new THREE.MeshBasicMaterial({ color: side === -1 ? 0x3ed486 : 0xf8d47b })
        );
        orb.position.set(side * 0.62, -0.06, 0.46);
        root.add(orb);
        if (side === -1) spark = orb;
      }
    } else {
      waveArm = new THREE.Group();
      waveArm.position.set(-0.44, -0.28, 0.02);
      const lArm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.46, 5), coatMat);
      lArm.position.set(-0.16, isTimeline ? 0.04 : -0.16, 0);
      lArm.rotation.z = isTimeline ? -1.05 : -0.38;
      waveArm.add(lArm);
      const lHand = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), skinMat);
      lHand.position.set(isTimeline ? -0.38 : -0.24, isTimeline ? 0.18 : -0.38, 0.04);
      waveArm.add(lHand);
      root.add(waveArm);

      // Right arm grouped for swinging stride animation
      rightArmGroup = new THREE.Group();
      rightArmGroup.position.set(0.46, -0.28, 0.02);
      const rArm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.46, 5), coatMat);
      rArm.position.set(0.1, -0.16, 0.04);
      rArm.rotation.z = 0.38;
      rightArmGroup.add(rArm);
      const rHand = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), skinMat);
      rHand.position.set(0.18, -0.38, 0.08);
      rightArmGroup.add(rHand);
      root.add(rightArmGroup);

      // Floating rotating emerald diamond crystal (timeline Loki)
      if (isTimeline) {
        spark = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.14, 0),
          new THREE.MeshBasicMaterial({ color: 0x3ed486 })
        );
        spark.position.set(-0.46, 0.42, 0.12);
        waveArm.add(spark);
      }
    }

    head.add(buildLowPolyLokiHair(hairMat));
    head.add(buildLowPolyHorns(goldMat, isTimeline ? 1 : 0.65));
    addLowPolyEyes(head, 0.02, 0.54, 0.2, 0x162b21);

    // Crisp angular smile bar
    const smirk = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.036, 0.04), makeFlatMat(0x5c382a));
    smirk.position.set(0.02, -0.18, 0.56);
    smirk.rotation.z = 0.1;
    head.add(smirk);
  } else if (character === 'he-who-remains-timeline') {
    // Low-poly He Who Remains: deep royal plum/purple cloak, gold collar, curly hair, beard, golden Citadel orb
    const robeMat = makeFlatMat(0x4b2868, { roughness: 0.62 });
    const cloakMat = makeFlatMat(0x2f1845, { roughness: 0.7 });
    const hairMat = makeFlatMat(0x161215, { roughness: 0.55 });
    const beardMat = makeFlatMat(0x241c1a, { roughness: 0.68 });
    const torsoY = isSeatedChar ? -0.34 : -0.56;

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.58, isSeatedChar ? 0.72 : 0.94, 6), robeMat);
    torso.position.y = torsoY;
    root.add(torso);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.34, 0.2, 6), goldMat);
    collar.position.set(0, isSeatedChar ? -0.02 : -0.14, 0);
    root.add(collar);

    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.11, isSeatedChar ? 0.66 : 0.84, 0.08), goldMat);
    belt.position.set(0, torsoY, 0.45);
    root.add(belt);

    if (!isSeatedChar) {
      const cape = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.24, 4), cloakMat);
      cape.position.set(0, -0.64, -0.32);
      cape.scale.set(1.12, 1, 0.28);
      cape.rotation.x = 0.2;
      root.add(cape);
    }

    for (const side of [-1, 1]) {
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.36), bootMat);
      boot.position.set(side * 0.22, isSeatedChar ? -0.94 : -1.04, isSeatedChar ? 0.48 : 0.08);
      root.add(boot);
      if (side === -1) leftBoot = boot;
      else rightBoot = boot;
    }

    waveArm = new THREE.Group();
    waveArm.position.set(-0.46, -0.28, 0.02);
    const lArm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.46, 5), robeMat);
    lArm.position.set(-0.14, isSeatedChar ? 0.04 : -0.12, 0.08);
    lArm.rotation.z = -0.58;
    waveArm.add(lArm);
    const lHand = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), charSkinMat);
    lHand.position.set(-0.26, isSeatedChar ? 0.14 : -0.26, 0.14);
    waveArm.add(lHand);
    spark = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      new THREE.MeshBasicMaterial({ color: 0xf8d47b })
    );
    spark.position.set(-0.28, isSeatedChar ? 0.32 : -0.02, 0.18);
    waveArm.add(spark);
    root.add(waveArm);

    rightArmGroup = new THREE.Group();
    rightArmGroup.position.set(0.46, -0.28, 0.02);
    const rArm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.46, 5), robeMat);
    rArm.position.set(0.12, -0.16, 0.04);
    rArm.rotation.z = 0.38;
    rightArmGroup.add(rArm);
    const rHand = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), charSkinMat);
    rHand.position.set(0.2, -0.38, 0.08);
    rightArmGroup.add(rHand);
    root.add(rightArmGroup);

    // Curly crown hair
    const topHair = new THREE.Mesh(new THREE.DodecahedronGeometry(0.64, 0), hairMat);
    topHair.position.set(0, 0.24, -0.04);
    topHair.scale.set(1.06, 0.88, 1.06);
    head.add(topHair);
    for (let i = -2; i <= 2; i++) {
      const curl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), hairMat);
      curl.position.set(i * 0.2, 0.54 - Math.abs(i) * 0.06, 0.16 - Math.abs(i) * 0.04);
      head.add(curl);
    }
    // Neat beard & mustache
    const beard = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.12), beardMat);
    beard.position.set(0, -0.36, 0.46);
    head.add(beard);
    addLowPolyEyes(head, 0.04, 0.54, 0.2, 0x1e1410);
    const grin = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.036, 0.04), makeFlatMat(0xf4ece0));
    grin.position.set(0, -0.2, 0.56);
    head.add(grin);
  } else if (character === 'sylvie-timeline') {
    // Low-poly Sylvie: dark olive-leather tunic, blonde bob hair, broken golden left horn, emerald spark
    const tunicMat = makeFlatMat(0x2d352e, { roughness: 0.65 });
    const leatherMat = makeFlatMat(0x1b1e1c, { roughness: 0.55 });
    const blondeMat = makeFlatMat(0xdfc07a, { roughness: 0.52 });
    const torsoY = isSeatedChar ? -0.34 : -0.56;

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.54, isSeatedChar ? 0.72 : 0.9, 6), tunicMat);
    torso.position.y = torsoY;
    root.add(torso);

    const shoulderTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.31, 0.16, 6), leatherMat);
    shoulderTrim.position.set(0, isSeatedChar ? -0.02 : -0.14, 0);
    root.add(shoulderTrim);

    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.08), goldMat);
    clasp.position.set(0, isSeatedChar ? -0.14 : -0.3, 0.42);
    root.add(clasp);

    for (const side of [-1, 1]) {
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.27, 0.34), bootMat);
      boot.position.set(side * 0.21, isSeatedChar ? -0.94 : -1.04, isSeatedChar ? 0.48 : 0.08);
      root.add(boot);
      if (side === -1) leftBoot = boot;
      else rightBoot = boot;
    }

    waveArm = new THREE.Group();
    waveArm.position.set(-0.44, -0.28, 0.02);
    const lArm = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.125, 0.46, 5), tunicMat);
    lArm.position.set(-0.14, isSeatedChar ? 0.04 : -0.12, 0.04);
    lArm.rotation.z = -0.68;
    waveArm.add(lArm);
    const lHand = new THREE.Mesh(new THREE.OctahedronGeometry(0.105, 0), charSkinMat);
    lHand.position.set(-0.28, isSeatedChar ? 0.16 : -0.26, 0.08);
    waveArm.add(lHand);
    spark = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.13, 0),
      new THREE.MeshBasicMaterial({ color: 0x3ed486 })
    );
    spark.position.set(-0.34, isSeatedChar ? 0.36 : -0.02, 0.12);
    waveArm.add(spark);
    root.add(waveArm);

    rightArmGroup = new THREE.Group();
    rightArmGroup.position.set(0.44, -0.28, 0.02);
    const rArm = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.125, 0.46, 5), tunicMat);
    rArm.position.set(0.12, -0.16, 0.04);
    rArm.rotation.z = 0.36;
    rightArmGroup.add(rArm);
    const rHand = new THREE.Mesh(new THREE.OctahedronGeometry(0.105, 0), charSkinMat);
    rHand.position.set(0.2, -0.38, 0.08);
    rightArmGroup.add(rHand);
    root.add(rightArmGroup);

    // Blonde bob hair
    const topHair = new THREE.Mesh(new THREE.DodecahedronGeometry(0.64, 0), blondeMat);
    topHair.position.set(0, 0.2, -0.06);
    topHair.scale.set(1.06, 0.9, 1.06);
    head.add(topHair);
    for (const side of [-1, 1]) {
      const bob = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.62, 0.36), blondeMat);
      bob.position.set(side * 0.56, -0.08, -0.02);
      bob.rotation.z = side * 0.1;
      head.add(bob);
    }

    // Iconic broken golden horn crown (left horn snapped short!)
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.56, 0.08, 6, 1, true, -Math.PI * 0.45, Math.PI * 0.9),
      goldMat
    );
    band.position.set(0, 0.28, 0.08);
    head.add(band);

    // Right intact curved horn
    const rHorn = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.52, 5), goldMat);
    rHorn.position.set(0.28, 0.56, 0.44);
    rHorn.rotation.set(0.18, 0, -0.34);
    head.add(rHorn);
    // Left broken stub horn
    const lHorn = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.24, 5), goldMat);
    lHorn.position.set(-0.28, 0.44, 0.44);
    lHorn.rotation.set(0.18, 0, 0.32);
    head.add(lHorn);

    addLowPolyEyes(head, 0.02, 0.54, 0.2, 0x162b21);
    const smirk = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.036, 0.04), makeFlatMat(0x5c382a));
    smirk.position.set(0, -0.18, 0.56);
    head.add(smirk);
  } else if (character === 'ravonna-timeline') {
    // Low-poly Ravonna Renslayer: sharp charcoal TVA Judge coat, amber-gold lapels, dark hair, glowing Time Stick baton
    const suitMat = makeFlatMat(0x262121, { roughness: 0.58 });
    const hairMat = makeFlatMat(0x1b1414, { roughness: 0.48 });
    const torsoY = isSeatedChar ? -0.34 : -0.56;

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.56, isSeatedChar ? 0.72 : 0.92, 6), suitMat);
    torso.position.y = torsoY;
    root.add(torso);

    const lapel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.31, 0.16, 6), orangeMat);
    lapel.position.set(0, isSeatedChar ? -0.02 : -0.14, 0);
    root.add(lapel);

    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.06), goldMat);
    badge.position.set(0.22, isSeatedChar ? -0.2 : -0.36, 0.42);
    root.add(badge);

    for (const side of [-1, 1]) {
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.27, 0.34), bootMat);
      boot.position.set(side * 0.21, isSeatedChar ? -0.94 : -1.04, isSeatedChar ? 0.48 : 0.08);
      root.add(boot);
      if (side === -1) leftBoot = boot;
      else rightBoot = boot;
    }

    waveArm = new THREE.Group();
    waveArm.position.set(-0.44, -0.28, 0.02);
    const lArm = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.125, 0.46, 5), suitMat);
    lArm.position.set(-0.12, -0.14, 0.04);
    lArm.rotation.z = -0.38;
    waveArm.add(lArm);
    const lHand = new THREE.Mesh(new THREE.OctahedronGeometry(0.105, 0), charSkinMat);
    lHand.position.set(-0.2, -0.36, 0.08);
    waveArm.add(lHand);
    root.add(waveArm);

    // Right arm holding glowing orange-amber TVA Time Stick baton
    rightArmGroup = new THREE.Group();
    rightArmGroup.position.set(0.44, -0.28, 0.02);
    const rArm = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.125, 0.46, 5), suitMat);
    rArm.position.set(0.14, -0.12, 0.08);
    rArm.rotation.set(-0.4, 0, 0.34);
    rightArmGroup.add(rArm);
    const baton = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.85, 6), makeFlatMat(0x3a322e, { metalness: 0.5 }));
    baton.position.set(0.28, 0.14, 0.22);
    baton.rotation.z = -0.22;
    rightArmGroup.add(baton);
    spark = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      new THREE.MeshBasicMaterial({ color: 0xef7835 })
    );
    spark.position.set(0.37, 0.56, 0.22);
    rightArmGroup.add(spark);
    root.add(rightArmGroup);

    // Sculpted dark wavy hair
    const topHair = new THREE.Mesh(new THREE.DodecahedronGeometry(0.64, 0), hairMat);
    topHair.position.set(0, 0.22, -0.06);
    topHair.scale.set(1.06, 0.9, 1.06);
    head.add(topHair);
    for (const side of [-1, 1]) {
      const wave = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.66, 0.36), hairMat);
      wave.position.set(side * 0.56, -0.08, -0.04);
      head.add(wave);
    }

    addLowPolyEyes(head, 0.02, 0.54, 0.2, 0x241814);
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.036, 0.04), makeFlatMat(0x5c342a));
    mouth.position.set(0, -0.18, 0.56);
    head.add(mouth);
  } else {
    // Low-poly Mobius (both timeline & Time Theater)
    const tweedMat = makeFlatMat(0x5a3b27, { roughness: 0.78 });
    const shirtMat = makeFlatMat(0xebe2d3, { roughness: 0.7 });
    const tieMat = makeFlatMat(0xd9a134, { roughness: 0.48, metalness: 0.12 });
    const hairMat = makeFlatMat(0xc4c1bc, { roughness: 0.52 });
    const stacheMat = makeFlatMat(0x9e9892, { roughness: 0.65 });
    const torsoY = isSeatedChar ? -0.34 : -0.56;

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.58, isSeatedChar ? 0.72 : 0.92, 6), tweedMat);
    torso.position.y = torsoY;
    root.add(torso);

    const shirt = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.46, 3), shirtMat);
    shirt.rotation.x = Math.PI;
    shirt.position.set(0, isSeatedChar ? -0.14 : -0.32, 0.42);
    root.add(shirt);

    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.09, isSeatedChar ? 0.42 : 0.52, 0.06), tieMat);
    tie.position.set(0, isSeatedChar ? -0.26 : -0.44, 0.46);
    root.add(tie);

    for (const side of [-1, 1]) {
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.34), bootMat);
      boot.position.set(side * 0.21, isSeatedChar ? -0.94 : -1.04, isSeatedChar ? 0.48 : 0.08);
      root.add(boot);
      if (side === -1) leftBoot = boot;
      else rightBoot = boot;
    }

    rightArmGroup = new THREE.Group();
    rightArmGroup.position.set(-0.46, -0.28, 0.02);
    const lArm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.46, 5), tweedMat);
    lArm.position.set(-0.1, -0.16, 0.04);
    lArm.rotation.z = -0.38;
    rightArmGroup.add(lArm);
    const lHand = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), skinMat);
    lHand.position.set(-0.18, -0.38, 0.08);
    rightArmGroup.add(lHand);
    root.add(rightArmGroup);

    // Right arm holding faceted glowing amber TemPad
    waveArm = new THREE.Group();
    waveArm.position.set(0.46, -0.34, 0.06);
    const rArm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.46, 5), tweedMat);
    rArm.position.set(0.14, -0.14, 0.14);
    rArm.rotation.set(-0.65, 0, 0.32);
    waveArm.add(rArm);

    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.06), makeFlatMat(0x28211d, { metalness: 0.4 }));
    pad.position.set(0.26, -0.06, 0.4);
    pad.rotation.set(-0.4, -0.18, 0);
    waveArm.add(pad);

    spark = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.32, 0.02),
      new THREE.MeshBasicMaterial({ color: 0xf2a13b })
    );
    spark.position.set(0.26, -0.06, 0.43);
    spark.rotation.set(-0.4, -0.18, 0);
    waveArm.add(spark);
    root.add(waveArm);

    head.add(buildLowPolyMobiusHair(hairMat));
    addLowPolyEyes(head, 0.04, 0.54, 0.2, 0x261c16);

    // Geometric handlebar mustache
    const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.09, 0.08), stacheMat);
    mustache.position.set(0, -0.12, 0.57);
    head.add(mustache);

    const grin = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.036, 0.04), makeFlatMat(0x5c3a2d));
    grin.position.set(0, -0.23, 0.56);
    head.add(grin);
  }

  root.add(head);
  return { root, head, waveArm, rightArmGroup, leftBoot, rightBoot, spark, halo };
}

export const TvaLowPolyFigure3D: React.FC<TvaLowPolyFigure3DProps> = ({
  character,
  width,
  height,
  celebrating = false,
  seated = false,
  walking = false,
  facingDir = 1,
  conjuring = false,
  isWatching = false,
  pulseKey = 0,
  ariaLabel,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({ celebrating, walking, facingDir, conjuring, isWatching, pulseTime: 0 });

  useEffect(() => {
    stateRef.current.celebrating = celebrating;
  }, [celebrating]);

  useEffect(() => {
    stateRef.current.walking = walking;
  }, [walking]);

  useEffect(() => {
    stateRef.current.facingDir = facingDir;
  }, [facingDir]);

  useEffect(() => {
    stateRef.current.conjuring = conjuring;
  }, [conjuring]);

  useEffect(() => {
    stateRef.current.isWatching = isWatching;
  }, [isWatching]);

  useEffect(() => {
    if (pulseKey > 0) stateRef.current.pulseTime = performance.now();
  }, [pulseKey]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 20);
    camera.position.set(0, 0.1, 5.2);
    camera.lookAt(0, -0.18, 0);

    // Crisp directional lighting to emphasize faceted low-poly planes
    scene.add(new THREE.AmbientLight(0xfff1dc, 0.65));
    const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.5);
    keyLight.position.set(3.2, 4.0, 3.2);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xf8b94c, 2.6);
    rimLight.position.set(-3.0, 2.4, -2.5);
    scene.add(rimLight);

    const accentLight = new THREE.PointLight(
      character === 'he-who-remains-timeline'
        ? 0xb87cff
        : character === 'ravonna-timeline' || character === 'mobius-theater' || character === 'mobius-timeline'
        ? 0xf2a13b
        : 0x3ed486,
      1.5,
      8
    );
    accentLight.position.set(character === 'mobius-theater' ? 1.5 : -1.5, -0.6, 2.0);
    scene.add(accentLight);

    const { root, head, waveArm, rightArmGroup, leftBoot, rightBoot, spark, halo } =
      buildLowPolyCharacter(character, seated);
    scene.add(root);

    const baseYaw =
      character === 'mobius-theater'
        ? 0.56
        : character === 'loki-theater'
        ? -0.56
        : seated
        ? -0.14
        : 0.18;
    root.rotation.y = baseYaw;

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const {
        celebrating: isCeleb,
        walking: isWalk,
        facingDir: dir,
        conjuring: isConjure,
        isWatching: watch,
        pulseTime,
      } = stateRef.current;

      if (isConjure) {
        // Dramatic God of Stories power-up swirl + levitation
        root.position.y = 0.18 + Math.sin(t * 7) * 0.08;
        root.rotation.y = baseYaw + Math.sin(t * 8) * 0.45;
        root.rotation.z += (0 - root.rotation.z) * 0.12;
        if (waveArm) waveArm.rotation.z = -0.45 + Math.sin(t * 10) * 0.12;
        if (rightArmGroup) rightArmGroup.rotation.z = 0.45 - Math.sin(t * 10) * 0.12;
      } else if (isWalk && !seated) {
        // Crisp walking stride: turn toward direction, bob up/down, swing boots & arms alternately
        const walkYaw = dir === 1 ? 0.85 : -0.85;
        root.rotation.y += (walkYaw - root.rotation.y) * 0.14;
        root.rotation.z += (dir * -0.07 - root.rotation.z) * 0.14;
        root.position.y = Math.abs(Math.sin(t * 10.5)) * 0.11;

        const stride = Math.sin(t * 10.5);
        if (leftBoot) {
          leftBoot.position.z = 0.08 + stride * 0.24;
          leftBoot.position.y = -1.04 + Math.max(0, stride) * 0.09;
        }
        if (rightBoot) {
          rightBoot.position.z = 0.08 - stride * 0.24;
          rightBoot.position.y = -1.04 + Math.max(0, -stride) * 0.09;
        }
        if (waveArm) {
          waveArm.rotation.x = -stride * 0.55;
          waveArm.rotation.z = 0;
        }
        if (rightArmGroup) {
          rightArmGroup.rotation.x = stride * 0.55;
          rightArmGroup.rotation.z = 0;
        }
      } else {
        root.position.y = seated ? Math.sin(t * 1.4) * 0.025 : Math.sin(t * 2.2) * 0.045;
        root.rotation.y += (baseYaw + Math.sin(t * 1.0) * (seated ? 0.08 : 0.14) - root.rotation.y) * 0.1;
        root.rotation.z += (0 - root.rotation.z) * 0.12;

        if (!seated) {
          if (leftBoot) {
            leftBoot.position.z += (0.08 - leftBoot.position.z) * 0.15;
            leftBoot.position.y += (-1.04 - leftBoot.position.y) * 0.15;
          }
          if (rightBoot) {
            rightBoot.position.z += (0.08 - rightBoot.position.z) * 0.15;
            rightBoot.position.y += (-1.04 - rightBoot.position.y) * 0.15;
          }
          if (rightArmGroup) {
            rightArmGroup.rotation.x += (0 - rightArmGroup.rotation.x) * 0.15;
            rightArmGroup.rotation.z += (0 - rightArmGroup.rotation.z) * 0.15;
          }
        }

        if (waveArm && character === 'loki-timeline') {
          waveArm.rotation.x += (0 - waveArm.rotation.x) * 0.15;
          waveArm.rotation.z = Math.sin(t * (isCeleb ? 12 : 2.8)) * 0.2;
        }
      }

      if (isCeleb && !isConjure) {
        root.position.y += Math.abs(Math.sin(t * 12)) * 0.3;
        root.rotation.y += Math.sin(t * 10) * 0.4;
      }

      const targetPitch = watch ? -0.24 : 0;
      head.rotation.x += (targetPitch - head.rotation.x) * 0.1;

      const sincePulse = pulseTime ? (performance.now() - pulseTime) / 1000 : 99;
      if (sincePulse < 0.6) {
        head.rotation.x -= Math.sin((sincePulse / 0.6) * Math.PI) * 0.14;
      }

      if (spark && character === 'loki-timeline') {
        const speed = isConjure ? 8.0 : 2.4;
        spark.rotation.y = t * speed;
        spark.rotation.x = t * speed * 0.5;
        const pulseScale = isConjure ? 1.55 + Math.sin(t * 14) * 0.25 : 1;
        spark.scale.setScalar(pulseScale);
      }

      if (halo) {
        halo.rotation.z = t * (isConjure ? 1.6 : 0.38);
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          const mat = mesh.material;
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else mat?.dispose();
        }
      });
      renderer.dispose();
    };
  }, [character, width, height, seated]);

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label={ariaLabel}
      style={{ width, height }}
      className="select-none pointer-events-none flex items-center justify-center"
    />
  );
};
