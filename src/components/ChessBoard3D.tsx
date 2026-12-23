import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { FILES, RANKS, isLightSquare, squareToPosition } from '../lib/chessHelpers';
import { createCoordinateLabelTexture, type ChessTexturePack } from '../three/textures';
import type { LastMove } from '../types/chess';

interface ChessBoard3DProps {
  textures: ChessTexturePack;
  selectedSquare: string | null;
  legalMoves: string[];
  captureSquares: Set<string>;
  lastMove: LastMove | null;
  checkKingSquare: string | null;
  onSquareClick: (square: string) => void;
}

const PulsingCheckSquare: React.FC<{ square: string }> = ({ square }) => {
  const matRef = useRef<THREE.MeshBasicMaterial>(null);
  const [x, , z] = squareToPosition(square);

  useFrame((state) => {
    if (!matRef.current) return;
    matRef.current.opacity = 0.42 + 0.34 * Math.sin(state.clock.elapsedTime * 4.4);
  });

  return (
    <mesh position={[x, 0.008, z]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[0.985, 0.985]} />
      <meshBasicMaterial ref={matRef} color="#9e2a2f" transparent opacity={0.62} depthWrite={false} />
    </mesh>
  );
};

export const ChessBoard3D: React.FC<ChessBoard3DProps> = ({
  textures,
  selectedSquare,
  legalMoves,
  captureSquares,
  lastMove,
  checkKingSquare,
  onSquareClick,
}) => {
  const squareData = useMemo(() => {
    const items: Array<{ square: string; x: number; z: number; light: boolean }> = [];
    for (const rank of RANKS) {
      for (const file of FILES) {
        const square = `${file}${rank}`;
        const [x, , z] = squareToPosition(square);
        items.push({ square, x, z, light: isLightSquare(square) });
      }
    }
    return items;
  }, []);

  const legalSet = useMemo(() => new Set(legalMoves), [legalMoves]);

  const mapleMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        map: textures.maple.map,
        bumpMap: textures.maple.bumpMap,
        bumpScale: 0.009,
        roughnessMap: textures.maple.roughnessMap,
        roughness: 0.44,
        metalness: 0.02,
        clearcoat: 0.58,
        clearcoatRoughness: 0.22,
      }),
    [textures]
  );

  const walnutMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        map: textures.walnut.map,
        bumpMap: textures.walnut.bumpMap,
        bumpScale: 0.013,
        roughnessMap: textures.walnut.roughnessMap,
        roughness: 0.48,
        metalness: 0.03,
        clearcoat: 0.56,
        clearcoatRoughness: 0.24,
      }),
    [textures]
  );

  const frameMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        map: textures.frameWalnut.map,
        bumpMap: textures.frameWalnut.bumpMap,
        bumpScale: 0.018,
        roughnessMap: textures.frameWalnut.roughnessMap,
        roughness: 0.38,
        metalness: 0.04,
        clearcoat: 0.72,
        clearcoatRoughness: 0.18,
      }),
    [textures]
  );

  const oakTableMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        map: textures.oakTable.map,
        bumpMap: textures.oakTable.bumpMap,
        bumpScale: 0.018,
        roughnessMap: textures.oakTable.roughnessMap,
        roughness: 0.62,
        metalness: 0.04,
        clearcoat: 0.24,
        clearcoatRoughness: 0.42,
      }),
    [textures]
  );

  const leatherMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: textures.leather.map,
        bumpMap: textures.leather.bumpMap,
        bumpScale: 0.012,
        roughnessMap: textures.leather.roughnessMap,
        roughness: 0.85,
        metalness: 0.04,
      }),
    [textures]
  );

  const brassMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#c9a96e',
        metalness: 0.9,
        roughness: 0.28,
      }),
    []
  );

  const labelTextures = useMemo(() => {
    const map: Record<string, THREE.CanvasTexture> = {};
    for (const f of FILES) map[f.toUpperCase()] = createCoordinateLabelTexture(f.toUpperCase());
    for (const r of RANKS) map[r] = createCoordinateLabelTexture(r);
    return map;
  }, []);

  useEffect(() => {
    return () => {
      mapleMat.dispose();
      walnutMat.dispose();
      frameMat.dispose();
      oakTableMat.dispose();
      leatherMat.dispose();
      brassMat.dispose();
      Object.values(labelTextures).forEach((t) => t.dispose());
    };
  }, [mapleMat, walnutMat, frameMat, oakTableMat, leatherMat, brassMat, labelTextures]);

  const handleTileClick = (square: string) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSquareClick(square);
  };

  // Coordinates for antique-brass mitered corner brackets
  const cornerSigns: Array<[number, number]> = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];

  return (
    <group>
      {/* 64 American Walnut & Curly Maple Inlaid Squares (top flush at y = 0) */}
      {squareData.map(({ square, x, z, light }) => {
        const isLast = lastMove && (lastMove.from === square || lastMove.to === square);
        const isSelected = selectedSquare === square;
        const isLegal = legalSet.has(square);
        const isCapture = captureSquares.has(square);

        return (
          <group key={square} position={[x, 0, z]}>
            <mesh
              position={[0, -0.06, 0]}
              material={light ? mapleMat : walnutMat}
              receiveShadow
              onClick={handleTileClick(square)}
            >
              <boxGeometry args={[0.997, 0.12, 0.997]} />
            </mesh>

            {/* Subtle warm amber wash for last move */}
            {isLast && !isSelected && (
              <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[0.985, 0.985]} />
                <meshBasicMaterial color="#c9a96e" transparent opacity={0.22} depthWrite={false} />
              </mesh>
            )}

            {/* Selected square warm parchment wash */}
            {isSelected && (
              <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[0.99, 0.99]} />
                <meshBasicMaterial color="#dfc594" transparent opacity={0.28} depthWrite={false} />
              </mesh>
            )}

            {/* Refined antique-brass legal move pip */}
            {isLegal && !isCapture && (
              <group position={[0, 0.007, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <mesh>
                  <circleGeometry args={[0.115, 28]} />
                  <meshBasicMaterial color="#c9a96e" transparent opacity={0.82} depthWrite={false} />
                </mesh>
                <mesh>
                  <ringGeometry args={[0.165, 0.195, 32]} />
                  <meshBasicMaterial color="#e5cf9e" transparent opacity={0.42} depthWrite={false} />
                </mesh>
              </group>
            )}

            {/* Capture ring indicator */}
            {isLegal && isCapture && (
              <mesh position={[0, 0.009, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.375, 0.445, 36]} />
                <meshBasicMaterial color="#c9a96e" transparent opacity={0.88} depthWrite={false} />
              </mesh>
            )}
          </group>
        );
      })}

      {/* Deep ruby check highlight */}
      {checkKingSquare && <PulsingCheckSquare square={checkKingSquare} />}

      {/* Recessed brushed antique-brass inlay fillet bordering the 8x8 grid */}
      <mesh position={[0, -0.018, -4.03]} material={brassMat} receiveShadow>
        <boxGeometry args={[8.12, 0.042, 0.055]} />
      </mesh>
      <mesh position={[0, -0.018, 4.03]} material={brassMat} receiveShadow>
        <boxGeometry args={[8.12, 0.042, 0.055]} />
      </mesh>
      <mesh position={[-4.03, -0.018, 0]} material={brassMat} receiveShadow>
        <boxGeometry args={[0.055, 0.042, 8.12]} />
      </mesh>
      <mesh position={[4.03, -0.018, 0]} material={brassMat} receiveShadow>
        <boxGeometry args={[0.055, 0.042, 8.12]} />
      </mesh>

      {/* Raised Mitered Walnut Frame Strips (top flush at y = 0.015) */}
      <mesh position={[0, -0.055, -4.38]} material={frameMat} receiveShadow castShadow>
        <boxGeometry args={[9.44, 0.14, 0.68]} />
      </mesh>
      <mesh position={[0, -0.055, 4.38]} material={frameMat} receiveShadow castShadow>
        <boxGeometry args={[9.44, 0.14, 0.68]} />
      </mesh>
      <mesh position={[-4.38, -0.055, 0]} material={frameMat} receiveShadow castShadow>
        <boxGeometry args={[0.68, 0.14, 8.08]} />
      </mesh>
      <mesh position={[4.38, -0.055, 0]} material={frameMat} receiveShadow castShadow>
        <boxGeometry args={[0.68, 0.14, 8.08]} />
      </mesh>

      {/* Solid Lower Walnut Cabinet Body */}
      <mesh position={[0, -0.24, 0]} material={frameMat} receiveShadow castShadow>
        <boxGeometry args={[9.4, 0.42, 9.4]} />
      </mesh>

      {/* Stepped lower plinth & subtle brass reveal */}
      <mesh position={[0, -0.445, 0]} material={brassMat} receiveShadow>
        <boxGeometry args={[9.48, 0.028, 9.48]} />
      </mesh>
      <mesh position={[0, -0.485, 0]} material={frameMat} receiveShadow castShadow>
        <boxGeometry args={[9.56, 0.06, 9.56]} />
      </mesh>

      {/* Brushed Antique-Brass Corner Brackets */}
      {cornerSigns.map(([sx, sz], i) => (
        <group key={i} position={[sx * 4.56, -0.04, sz * 4.56]}>
          <mesh material={brassMat} receiveShadow>
            <boxGeometry args={[0.38, 0.125, 0.38]} />
          </mesh>
        </group>
      ))}

      {/* Engraved Antique-Brass Coordinate Labels on all 4 borders */}
      {FILES.map((file, idx) => {
        const x = idx - 3.5;
        const tex = labelTextures[file.toUpperCase()];
        return (
          <React.Fragment key={file}>
            <mesh position={[x, 0.017, 4.38]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.4, 0.4]} />
              <meshBasicMaterial map={tex} transparent opacity={0.94} depthWrite={false} />
            </mesh>
            <mesh position={[x, 0.017, -4.38]} rotation={[-Math.PI / 2, 0, Math.PI]}>
              <planeGeometry args={[0.4, 0.4]} />
              <meshBasicMaterial map={tex} transparent opacity={0.94} depthWrite={false} />
            </mesh>
          </React.Fragment>
        );
      })}

      {RANKS.map((rank, idx) => {
        const z = idx - 3.5;
        const tex = labelTextures[rank];
        return (
          <React.Fragment key={rank}>
            <mesh position={[-4.38, 0.017, z]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.4, 0.4]} />
              <meshBasicMaterial map={tex} transparent opacity={0.94} depthWrite={false} />
            </mesh>
            <mesh position={[4.38, 0.017, z]} rotation={[-Math.PI / 2, 0, Math.PI]}>
              <planeGeometry args={[0.4, 0.4]} />
              <meshBasicMaterial map={tex} transparent opacity={0.94} depthWrite={false} />
            </mesh>
          </React.Fragment>
        );
      })}

      {/* Pebbled Saddle-Leather Desk Blotter Mat under the chess cabinet */}
      <mesh position={[0, -0.525, 0]} material={leatherMat} receiveShadow>
        <boxGeometry args={[12.8, 0.025, 11.2]} />
      </mesh>
      {/* Delicate brass edge trim on the desk blotter */}
      <mesh position={[0, -0.528, 0]} material={brassMat} receiveShadow>
        <boxGeometry args={[12.86, 0.014, 11.26]} />
      </mesh>

      {/* Wide Smoked European Oak Study Table */}
      <mesh position={[0, -0.68, 0]} material={oakTableMat} receiveShadow>
        <boxGeometry args={[34, 0.28, 26]} />
      </mesh>
    </group>
  );
};
