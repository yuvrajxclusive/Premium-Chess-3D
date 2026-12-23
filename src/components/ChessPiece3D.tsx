import React, { useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import type { StauntonGeometryCache } from '../three/stauntonGeometry';
import type { PieceColor, PieceType } from '../types/chess';
import { squareToPosition } from '../lib/chessHelpers';

interface ChessPiece3DProps {
  id: string;
  type: PieceType;
  color: PieceColor;
  square: string;
  geometryCache: StauntonGeometryCache;
  material: THREE.MeshPhysicalMaterial;
  accentMaterial: THREE.MeshStandardMaterial;
  brassMaterial: THREE.MeshStandardMaterial;
  feltMaterial: THREE.MeshStandardMaterial;
  isSelected: boolean;
  isInteractable: boolean;
  onSelect: (square: string) => void;
  animateFrom?: string | null;
  /** Optional world position override (used for captured pieces resting on the study table) */
  staticPosition?: [number, number, number];
  scale?: number;
}

const FELT_SCALE: Record<PieceType, number> = {
  p: 1.0,
  r: 1.1,
  n: 1.1,
  b: 1.06,
  q: 1.17,
  k: 1.24,
};

export const ChessPiece3D: React.FC<ChessPiece3DProps> = React.memo(
  ({
    type,
    color,
    square,
    geometryCache,
    material,
    accentMaterial,
    brassMaterial,
    feltMaterial,
    isSelected,
    isInteractable,
    onSelect,
    animateFrom,
    staticPosition,
    scale = 1,
  }) => {
    const groupRef = useRef<THREE.Group>(null);
    const [hovered, setHovered] = useState(false);

    const targetPos = useMemo(() => {
      if (staticPosition) {
        return new THREE.Vector3(staticPosition[0], staticPosition[1], staticPosition[2]);
      }
      const [x, y, z] = squareToPosition(square);
      return new THREE.Vector3(x, y, z);
    }, [square, staticPosition]);

    const initialFrom = useMemo(() => {
      if (!staticPosition && animateFrom) {
        const [x, y, z] = squareToPosition(animateFrom);
        return new THREE.Vector3(x, y, z);
      }
      return targetPos.clone();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const animRef = useRef<{
      from: THREE.Vector3;
      to: THREE.Vector3;
      progress: number;
      active: boolean;
    }>({
      from: initialFrom,
      to: targetPos.clone(),
      progress: !staticPosition && animateFrom ? 0 : 1,
      active: Boolean(!staticPosition && animateFrom),
    });

    const lastSquareRef = useRef<string>(square);
    const liftRef = useRef<number>(0);

    if (!staticPosition && lastSquareRef.current !== square) {
      const startVec = animateFrom
        ? new THREE.Vector3(...squareToPosition(animateFrom))
        : groupRef.current
          ? groupRef.current.position.clone()
          : new THREE.Vector3(...squareToPosition(lastSquareRef.current));
      startVec.y = 0;

      animRef.current = {
        from: startVec,
        to: targetPos.clone(),
        progress: 0,
        active: true,
      };
      lastSquareRef.current = square;
    }

    useFrame((state, delta) => {
      if (staticPosition) return;
      const group = groupRef.current;
      if (!group) return;

      const dt = Math.min(delta, 0.05);
      const anim = animRef.current;

      const desiredLift = isSelected
        ? 0.24 + Math.sin(state.clock.elapsedTime * 3.8) * 0.03
        : hovered && isInteractable
          ? 0.065
          : 0;
      liftRef.current = THREE.MathUtils.lerp(liftRef.current, desiredLift, 1 - Math.exp(-14 * dt));

      if (anim.active) {
        anim.progress = Math.min(1, anim.progress + dt * 3.6);
        const t = anim.progress;
        const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

        group.position.x = THREE.MathUtils.lerp(anim.from.x, anim.to.x, eased);
        group.position.z = THREE.MathUtils.lerp(anim.from.z, anim.to.z, eased);

        const dist = anim.from.distanceTo(anim.to);
        const peakHeight = Math.min(1.12, 0.42 + dist * 0.14);
        const arc = Math.sin(t * Math.PI) * peakHeight;
        group.position.y = arc + liftRef.current * (1 - t);

        if (anim.progress >= 1) {
          anim.active = false;
          group.position.set(anim.to.x, liftRef.current, anim.to.z);
        }
      } else {
        group.position.x = THREE.MathUtils.lerp(group.position.x, targetPos.x, 1 - Math.exp(-16 * dt));
        group.position.z = THREE.MathUtils.lerp(group.position.z, targetPos.z, 1 - Math.exp(-16 * dt));
        group.position.y = liftRef.current;
      }
    });

    const rotationY =
      staticPosition
        ? color === 'w'
          ? 0.4
          : Math.PI - 0.4
        : type === 'n'
          ? color === 'w'
            ? 0
            : Math.PI
          : 0;

    const handleClick = (e: ThreeEvent<MouseEvent>) => {
      if (staticPosition) return;
      e.stopPropagation();
      onSelect(square);
    };

    const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
      if (staticPosition) return;
      e.stopPropagation();
      if (isInteractable) {
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }
    };

    const handlePointerOut = () => {
      if (staticPosition) return;
      setHovered(false);
      document.body.style.cursor = 'auto';
    };

    const feltScale = FELT_SCALE[type];

    return (
      <group
        ref={groupRef}
        position={[initialFrom.x, initialFrom.y, initialFrom.z]}
        rotation={[0, rotationY, 0]}
        scale={[scale, scale, scale]}
        onClick={handleClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      >
        {/* Heritage baize green felt cushion pad under piece base */}
        <mesh
          geometry={geometryCache.feltBase}
          material={feltMaterial}
          position={[0, 0.011, 0]}
          scale={[feltScale, 1, feltScale]}
          receiveShadow
        />

        {type === 'p' && (
          <>
            <mesh geometry={geometryCache.pawnBody} material={material} castShadow receiveShadow />
            <mesh
              geometry={geometryCache.pawnHead}
              material={material}
              position={[0, 0.85, 0]}
              castShadow
              receiveShadow
            />
          </>
        )}

        {type === 'r' && (
          <>
            <mesh geometry={geometryCache.rookBody} material={material} castShadow receiveShadow />
            <mesh
              geometry={geometryCache.rookWell}
              material={accentMaterial}
              position={[0, 0.865, 0]}
              receiveShadow
            />
            {Array.from({ length: 6 }).map((_, i) => {
              const angle = (i / 6) * Math.PI * 2;
              const r = 0.195;
              return (
                <mesh
                  key={i}
                  geometry={geometryCache.rookMerlon}
                  material={material}
                  position={[Math.cos(angle) * r, 0.96, Math.sin(angle) * r]}
                  rotation={[0, -angle + Math.PI / 2, 0]}
                  castShadow
                  receiveShadow
                />
              );
            })}
          </>
        )}

        {type === 'n' && (
          <>
            <mesh geometry={geometryCache.knightBase} material={material} castShadow receiveShadow />
            <group position={[0, 0.25, 0]} scale={[0.92, 0.96, 0.92]}>
              <mesh geometry={geometryCache.knightHead} material={material} castShadow receiveShadow />
              <mesh geometry={geometryCache.knightMane} material={material} castShadow receiveShadow />
              <mesh
                geometry={geometryCache.knightEar}
                material={material}
                position={[-0.075, 0.96, 0.04]}
                rotation={[0.22, 0, 0.18]}
                castShadow
              />
              <mesh
                geometry={geometryCache.knightEar}
                material={material}
                position={[0.075, 0.96, 0.04]}
                rotation={[0.22, 0, -0.18]}
                castShadow
              />
              <mesh
                geometry={geometryCache.knightEye}
                material={accentMaterial}
                position={[0.135, 0.72, -0.16]}
              />
              <mesh
                geometry={geometryCache.knightEye}
                material={accentMaterial}
                position={[-0.135, 0.72, -0.16]}
              />
            </group>
          </>
        )}

        {type === 'b' && (
          <>
            <mesh geometry={geometryCache.bishopBody} material={material} castShadow receiveShadow />
            <mesh
              geometry={geometryCache.bishopMitreCut}
              material={accentMaterial}
              position={[0.048, 1.15, 0]}
              rotation={[0, 0, 0.68]}
            />
            <mesh
              geometry={geometryCache.bishopFinial}
              material={material}
              position={[0, 1.4, 0]}
              castShadow
              receiveShadow
            />
          </>
        )}

        {type === 'q' && (
          <>
            <mesh geometry={geometryCache.queenBody} material={material} castShadow receiveShadow />
            {/* Subtle heirloom brass collar band near base */}
            <mesh position={[0, 0.145, 0]} rotation={[Math.PI / 2, 0, 0]} material={brassMaterial}>
              <torusGeometry args={[0.296, 0.008, 10, 36]} />
            </mesh>
            {Array.from({ length: 8 }).map((_, i) => {
              const angle = (i / 8) * Math.PI * 2;
              const r = 0.215;
              return (
                <mesh
                  key={i}
                  geometry={geometryCache.queenPoint}
                  material={material}
                  position={[Math.cos(angle) * r, 1.385, Math.sin(angle) * r]}
                  castShadow
                />
              );
            })}
            <mesh
              geometry={geometryCache.queenBall}
              material={material}
              position={[0, 1.52, 0]}
              castShadow
              receiveShadow
            />
          </>
        )}

        {type === 'k' && (
          <>
            <mesh geometry={geometryCache.kingBody} material={material} castShadow receiveShadow />
            {/* Subtle heirloom brass collar band near base */}
            <mesh position={[0, 0.155, 0]} rotation={[Math.PI / 2, 0, 0]} material={brassMaterial}>
              <torusGeometry args={[0.312, 0.009, 10, 36]} />
            </mesh>
            <group position={[0, 1.71, 0]}>
              <mesh geometry={geometryCache.kingCrossV} material={material} castShadow receiveShadow />
              <mesh
                geometry={geometryCache.kingCrossH}
                material={material}
                position={[0, 0.03, 0]}
                castShadow
                receiveShadow
              />
            </group>
          </>
        )}

        {/* Understated warm antique-brass selection ring */}
        {isSelected && !staticPosition && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -liftRef.current + 0.014, 0]}>
            <ringGeometry args={[0.36, 0.43, 40]} />
            <meshBasicMaterial color="#c9a96e" transparent opacity={0.9} side={THREE.DoubleSide} />
          </mesh>
        )}
      </group>
    );
  }
);

ChessPiece3D.displayName = 'ChessPiece3D';
