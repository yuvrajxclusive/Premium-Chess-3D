import * as THREE from 'three';

function latheFromProfile(points: Array<[number, number]>, segments = 36): THREE.LatheGeometry {
  const vecs = points.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r), y));
  const geo = new THREE.LatheGeometry(vecs, segments);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a realistic sculpted 3D Staunton Knight horse head using layered
 * extruded shapes for the skull, snout, neck crest, flowing mane, and ears.
 */
function createKnightHeadGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  // Start at base of neck resting on pedestal
  s.moveTo(-0.18, 0.0);
  // Sweeping chest upward
  s.bezierCurveTo(-0.22, 0.14, -0.18, 0.32, -0.07, 0.44);
  // Throat under jaw
  s.bezierCurveTo(-0.02, 0.50, 0.06, 0.52, 0.13, 0.49);
  // Cheek & lower jaw
  s.bezierCurveTo(0.20, 0.46, 0.28, 0.45, 0.34, 0.47);
  // Muzzle tip / nostrils
  s.bezierCurveTo(0.39, 0.49, 0.41, 0.55, 0.37, 0.60);
  // Upper nose bridge
  s.bezierCurveTo(0.30, 0.66, 0.21, 0.72, 0.13, 0.79);
  // Forehead / brow
  s.bezierCurveTo(0.08, 0.84, 0.05, 0.90, 0.03, 0.94);
  // Pointed front ear
  s.lineTo(-0.01, 1.03);
  s.lineTo(-0.06, 0.93);
  // Crown / back ear recess
  s.bezierCurveTo(-0.10, 0.93, -0.12, 0.90, -0.14, 0.85);
  // Arched neck & sculpted mane ridges
  s.bezierCurveTo(-0.24, 0.78, -0.29, 0.64, -0.28, 0.48);
  s.bezierCurveTo(-0.27, 0.34, -0.24, 0.18, -0.18, 0.0);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.035,
    bevelSegments: 5,
    curveSegments: 22,
  });
  // Center along Z axis
  geo.translate(0, 0, -0.11);
  // Rotate so the horse faces forward along -Z (towards opponent) when unrotated
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createKnightManeGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.20, 0.14);
  s.bezierCurveTo(-0.28, 0.28, -0.31, 0.46, -0.30, 0.64);
  s.bezierCurveTo(-0.28, 0.78, -0.20, 0.88, -0.10, 0.93);
  s.bezierCurveTo(-0.13, 0.84, -0.19, 0.74, -0.21, 0.60);
  s.bezierCurveTo(-0.22, 0.44, -0.19, 0.28, -0.15, 0.14);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.018,
    bevelSegments: 3,
    curveSegments: 16,
  });
  geo.translate(0, 0, -0.045);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createKnightEarGeometry(): THREE.ConeGeometry {
  const geo = new THREE.ConeGeometry(0.052, 0.16, 10);
  geo.computeVertexNormals();
  return geo;
}

function createCrossVertical(): THREE.BoxGeometry {
  return new THREE.BoxGeometry(0.072, 0.24, 0.072);
}

function createCrossHorizontal(): THREE.BoxGeometry {
  return new THREE.BoxGeometry(0.20, 0.068, 0.068);
}

export interface StauntonGeometryCache {
  pawnBody: THREE.LatheGeometry;
  pawnHead: THREE.SphereGeometry;
  rookBody: THREE.LatheGeometry;
  rookWell: THREE.CylinderGeometry;
  rookMerlon: THREE.BoxGeometry;
  knightBase: THREE.LatheGeometry;
  knightHead: THREE.ExtrudeGeometry;
  knightMane: THREE.ExtrudeGeometry;
  knightEar: THREE.ConeGeometry;
  knightEye: THREE.SphereGeometry;
  bishopBody: THREE.LatheGeometry;
  bishopFinial: THREE.SphereGeometry;
  bishopMitreCut: THREE.BoxGeometry;
  queenBody: THREE.LatheGeometry;
  queenBall: THREE.SphereGeometry;
  queenPoint: THREE.SphereGeometry;
  kingBody: THREE.LatheGeometry;
  kingCrossV: THREE.BoxGeometry;
  kingCrossH: THREE.BoxGeometry;
  feltBase: THREE.CylinderGeometry;
  dispose: () => void;
}

export function createStauntonGeometryCache(): StauntonGeometryCache {
  // All pieces stand flush at y = 0. Felt pad occupies y = 0..0.022.
  const pawnBody = latheFromProfile([
    [0.29, 0.02],
    [0.29, 0.07],
    [0.25, 0.12],
    [0.26, 0.16],
    [0.19, 0.22],
    [0.14, 0.36],
    [0.105, 0.56],
    [0.16, 0.61],
    [0.155, 0.645],
    [0.10, 0.68],
    [0.095, 0.72],
  ]);
  const pawnHead = new THREE.SphereGeometry(0.165, 28, 22);

  const rookBody = latheFromProfile([
    [0.32, 0.02],
    [0.32, 0.08],
    [0.275, 0.14],
    [0.285, 0.18],
    [0.22, 0.24],
    [0.185, 0.48],
    [0.165, 0.72],
    [0.23, 0.79],
    [0.245, 0.85],
    [0.245, 0.92],
    [0.20, 0.92],
    [0.20, 0.86],
    [0.01, 0.86],
  ]);
  const rookWell = new THREE.CylinderGeometry(0.17, 0.17, 0.03, 24);
  const rookMerlon = new THREE.BoxGeometry(0.10, 0.13, 0.085);

  const knightBase = latheFromProfile([
    [0.32, 0.02],
    [0.32, 0.08],
    [0.27, 0.14],
    [0.28, 0.18],
    [0.215, 0.24],
    [0.22, 0.275],
    [0.18, 0.30],
    [0.01, 0.30],
  ]);
  const knightHead = createKnightHeadGeometry();
  const knightMane = createKnightManeGeometry();
  const knightEar = createKnightEarGeometry();
  const knightEye = new THREE.SphereGeometry(0.024, 12, 10);

  const bishopBody = latheFromProfile([
    [0.31, 0.02],
    [0.31, 0.08],
    [0.26, 0.14],
    [0.27, 0.18],
    [0.205, 0.25],
    [0.145, 0.48],
    [0.11, 0.74],
    [0.185, 0.80],
    [0.175, 0.84],
    [0.115, 0.88],
    [0.175, 1.00],
    [0.185, 1.12],
    [0.14, 1.25],
    [0.075, 1.33],
    [0.03, 1.36],
  ]);
  const bishopFinial = new THREE.SphereGeometry(0.055, 20, 16);
  const bishopMitreCut = new THREE.BoxGeometry(0.21, 0.024, 0.09);

  const queenBody = latheFromProfile([
    [0.34, 0.02],
    [0.34, 0.08],
    [0.285, 0.15],
    [0.295, 0.20],
    [0.225, 0.27],
    [0.16, 0.56],
    [0.125, 0.88],
    [0.21, 0.95],
    [0.20, 1.00],
    [0.135, 1.04],
    [0.17, 1.18],
    [0.245, 1.34],
    [0.215, 1.38],
    [0.155, 1.35],
    [0.095, 1.44],
    [0.035, 1.47],
  ]);
  const queenBall = new THREE.SphereGeometry(0.068, 22, 18);
  const queenPoint = new THREE.SphereGeometry(0.04, 14, 12);

  const kingBody = latheFromProfile([
    [0.36, 0.02],
    [0.36, 0.09],
    [0.30, 0.16],
    [0.315, 0.22],
    [0.24, 0.30],
    [0.17, 0.62],
    [0.135, 0.96],
    [0.23, 1.04],
    [0.22, 1.09],
    [0.15, 1.14],
    [0.185, 1.30],
    [0.255, 1.44],
    [0.225, 1.49],
    [0.14, 1.54],
    [0.095, 1.57],
    [0.04, 1.59],
  ]);
  const kingCrossV = createCrossVertical();
  const kingCrossH = createCrossHorizontal();

  const feltBase = new THREE.CylinderGeometry(0.28, 0.29, 0.022, 32);

  return {
    pawnBody,
    pawnHead,
    rookBody,
    rookWell,
    rookMerlon,
    knightBase,
    knightHead,
    knightMane,
    knightEar,
    knightEye,
    bishopBody,
    bishopFinial,
    bishopMitreCut,
    queenBody,
    queenBall,
    queenPoint,
    kingBody,
    kingCrossV,
    kingCrossH,
    feltBase,
    dispose: () => {
      pawnBody.dispose();
      pawnHead.dispose();
      rookBody.dispose();
      rookWell.dispose();
      rookMerlon.dispose();
      knightBase.dispose();
      knightHead.dispose();
      knightMane.dispose();
      knightEar.dispose();
      knightEye.dispose();
      bishopBody.dispose();
      bishopFinial.dispose();
      bishopMitreCut.dispose();
      queenBody.dispose();
      queenBall.dispose();
      queenPoint.dispose();
      kingBody.dispose();
      kingCrossV.dispose();
      kingCrossH.dispose();
      feltBase.dispose();
    },
  };
}
