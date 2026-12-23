import React, { useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  AdaptiveDpr,
  ContactShadows,
  Environment,
  Lightformer,
  OrbitControls,
} from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { ChessBoard3D } from './ChessBoard3D';
import { ChessPiece3D } from './ChessPiece3D';
import { createChessTexturePack } from '../three/textures';
import { createStauntonGeometryCache } from '../three/stauntonGeometry';
import type {
  BoardPiece,
  CameraViewMode,
  CapturedPieces,
  LastMove,
  PieceColor,
} from '../types/chess';

export interface ChessSceneHandle {
  resetView: () => void;
}

interface ChessSceneProps {
  pieces: BoardPiece[];
  captured: CapturedPieces;
  selectedSquare: string | null;
  legalMoves: string[];
  captureSquares: Set<string>;
  lastMove: LastMove | null;
  checkKingSquare: string | null;
  playerOrientation: PieceColor;
  viewMode: CameraViewMode;
  canInteractColor: (color: PieceColor) => boolean;
  onSquareClick: (square: string) => void;
}

const getCameraPose = (orientation: PieceColor, viewMode: CameraViewMode) => {
  const zSign = orientation === 'w' ? 1 : -1;
  if (viewMode === 'top') {
    // Crisp overhead tournament plan view
    return {
      position: new THREE.Vector3(0, 15.8, 0.35 * zSign),
      target: new THREE.Vector3(0, 0, 0),
    };
  }
  if (viewMode === 'free') {
    // Dramatic low hero angle for free 360° exploration
    return {
      position: new THREE.Vector3(6.8 * zSign, 5.4, 9.2 * zSign),
      target: new THREE.Vector3(0, 0.35, 0),
    };
  }
  // Classic balanced seated Staunton view
  return {
    position: new THREE.Vector3(0, 9.6, 11.8 * zSign),
    target: new THREE.Vector3(0, -0.25, 0),
  };
};

interface InnerSceneProps extends ChessSceneProps {
  resetCounter: number;
}

const CameraRig: React.FC<{
  orientation: PieceColor;
  viewMode: CameraViewMode;
  resetCounter: number;
}> = ({ orientation, viewMode, resetCounter }) => {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const transitionRef = useRef<{
    active: boolean;
    goalPos: THREE.Vector3;
    goalTarget: THREE.Vector3;
  }>({
    active: false,
    goalPos: new THREE.Vector3(),
    goalTarget: new THREE.Vector3(),
  });

  useEffect(() => {
    const pose = getCameraPose(orientation, viewMode);
    transitionRef.current = {
      active: true,
      goalPos: pose.position,
      goalTarget: pose.target,
    };
  }, [orientation, viewMode, resetCounter]);

  useFrame((_, delta) => {
    const tr = transitionRef.current;
    const ctrl = controlsRef.current;
    if (!tr.active || !ctrl) return;
    const alpha = 1 - Math.exp(-7.5 * Math.min(delta, 0.05));
    camera.position.lerp(tr.goalPos, alpha);
    ctrl.target.lerp(tr.goalTarget, alpha);
    ctrl.update();

    if (
      camera.position.distanceTo(tr.goalPos) < 0.025 &&
      ctrl.target.distanceTo(tr.goalTarget) < 0.02
    ) {
      camera.position.copy(tr.goalPos);
      ctrl.target.copy(tr.goalTarget);
      ctrl.update();
      tr.active = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enablePan={viewMode === 'free'}
      enableDamping
      dampingFactor={0.06}
      enableRotate={viewMode !== 'top'}
      minDistance={viewMode === 'free' ? 3.2 : 5.2}
      maxDistance={23}
      minPolarAngle={viewMode === 'top' ? 0.02 : 0.14}
      maxPolarAngle={viewMode === 'free' ? Math.PI / 2 - 0.05 : Math.PI / 2 - 0.16}
      onStart={() => {
        transitionRef.current.active = false;
      }}
    />
  );
};

const InnerScene: React.FC<InnerSceneProps> = ({
  pieces,
  captured,
  selectedSquare,
  legalMoves,
  captureSquares,
  lastMove,
  checkKingSquare,
  playerOrientation,
  viewMode,
  canInteractColor,
  onSquareClick,
  resetCounter,
}) => {
  const textures = useMemo(() => createChessTexturePack(), []);
  const geometryCache = useMemo(() => createStauntonGeometryCache(), []);

  // Aged French Boxwood / Antique Ivory with rich clearcoat polish
  const whitePieceMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        map: textures.ivoryPiece.map,
        bumpMap: textures.ivoryPiece.bumpMap,
        bumpScale: 0.0055,
        roughnessMap: textures.ivoryPiece.roughnessMap,
        roughness: 0.22,
        metalness: 0.02,
        clearcoat: 0.84,
        clearcoatRoughness: 0.14,
        reflectivity: 0.72,
      }),
    [textures]
  );

  // Hand-rubbed Macassar Ebony with deep lacquer sheen
  const blackPieceMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        map: textures.ebonyPiece.map,
        bumpMap: textures.ebonyPiece.bumpMap,
        bumpScale: 0.008,
        roughnessMap: textures.ebonyPiece.roughnessMap,
        roughness: 0.2,
        metalness: 0.09,
        clearcoat: 0.94,
        clearcoatRoughness: 0.11,
        reflectivity: 0.85,
      }),
    [textures]
  );

  const whiteAccentMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#6b5338', roughness: 0.44, metalness: 0.18 }),
    []
  );
  const blackAccentMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#c9a96e', roughness: 0.26, metalness: 0.86 }),
    []
  );
  const brassMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#c9a96e', roughness: 0.24, metalness: 0.92 }),
    []
  );
  const feltMat = useMemo(
    () => new THREE.MeshStandardMaterial({ map: textures.felt, roughness: 0.96, metalness: 0 }),
    [textures]
  );

  useEffect(() => {
    return () => {
      textures.dispose();
      geometryCache.dispose();
      whitePieceMat.dispose();
      blackPieceMat.dispose();
      whiteAccentMat.dispose();
      blackAccentMat.dispose();
      brassMat.dispose();
      feltMat.dispose();
    };
  }, [
    textures,
    geometryCache,
    whitePieceMat,
    blackPieceMat,
    whiteAccentMat,
    blackAccentMat,
    brassMat,
    feltMat,
  ]);

  return (
    <>
      <AdaptiveDpr pixelated />
      <color attach="background" args={['#0d0b09']} />
      <fog attach="fog" args={['#0d0b09', 18, 38]} />

      {/* Natural Private-Study Multi-Layer Lighting */}
      <hemisphereLight args={['#ffefd9', '#1e1812', 0.34]} />

      {/* Warm Golden-Hour Window Key Light with 2048x2048 crisp shadows */}
      <directionalLight
        position={[7.2, 13.0, 6.0]}
        intensity={2.55}
        color="#ffefd2"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-7.8}
        shadow-camera-right={7.8}
        shadow-camera-top={7.8}
        shadow-camera-bottom={-7.8}
        shadow-camera-near={2}
        shadow-camera-far={32}
        shadow-bias={-0.00028}
        shadow-normalBias={0.022}
        shadow-radius={2.4}
      />

      {/* Cool North Sky Window Fill for realistic warm/cool separation */}
      <directionalLight position={[-9.2, 8.2, -5.5]} intensity={0.9} color="#c1d5ef" />

      {/* Warm Back-Rim Light sculpting every ebony Knight mane & Queen coronet */}
      <pointLight position={[0, 5.2, -9.8]} intensity={2.1} distance={26} color="#f0d39a" />
      <pointLight position={[-6.8, 3.8, 8.2]} intensity={0.75} distance={18} color="#f5dfc0" />
      <pointLight position={[7.0, 3.6, 8.0]} intensity={0.55} distance={16} color="#e5c88c" />

      {/* Zero-network procedural photographic studio softboxes */}
      <Environment resolution={256} frames={1} environmentIntensity={0.88}>
        <Lightformer
          form="rect"
          intensity={2.1}
          color="#fff4e0"
          position={[0, 10, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[14, 14, 1]}
        />
        <Lightformer
          form="rect"
          intensity={2.9}
          color="#ffebd0"
          position={[10, 5, 4]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[10, 5, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.35}
          color="#c7d8ef"
          position={[-10, 4, -3]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[10, 5, 1]}
        />
        <Lightformer
          form="ring"
          intensity={1.25}
          color="#e8ca8c"
          position={[0, 3.2, -10]}
          scale={[6.5, 6.5, 1]}
        />
      </Environment>

      <ChessBoard3D
        textures={textures}
        selectedSquare={selectedSquare}
        legalMoves={legalMoves}
        captureSquares={captureSquares}
        lastMove={lastMove}
        checkKingSquare={checkKingSquare}
        onSquareClick={onSquareClick}
      />

      {/* Active Pieces */}
      <group>
        {pieces.map((p) => {
          const animateFrom = lastMove && lastMove.to === p.square ? lastMove.from : null;
          return (
            <ChessPiece3D
              key={p.id}
              id={p.id}
              type={p.type}
              color={p.color}
              square={p.square}
              geometryCache={geometryCache}
              material={p.color === 'w' ? whitePieceMat : blackPieceMat}
              accentMaterial={p.color === 'w' ? whiteAccentMat : blackAccentMat}
              brassMaterial={brassMat}
              feltMaterial={feltMat}
              isSelected={selectedSquare === p.square}
              isInteractable={canInteractColor(p.color)}
              onSelect={onSquareClick}
              animateFrom={animateFrom}
            />
          );
        })}
      </group>

      {/* Captured Black Pieces on the leather desk mat (left side) */}
      <group>
        {captured.whiteCaptured.map((t, i) => {
          const col = Math.floor(i / 8);
          const row = i % 8;
          return (
            <ChessPiece3D
              key={`cap-b-${i}-${t}`}
              id={`cap-b-${i}-${t}`}
              type={t}
              color="b"
              square=""
              staticPosition={[-5.35 - col * 0.62, -0.512, 2.8 - row * 0.78]}
              scale={0.78}
              geometryCache={geometryCache}
              material={blackPieceMat}
              accentMaterial={blackAccentMat}
              brassMaterial={brassMat}
              feltMaterial={feltMat}
              isSelected={false}
              isInteractable={false}
              onSelect={() => {}}
            />
          );
        })}
      </group>

      {/* Captured White Pieces on the leather desk mat (right side) */}
      <group>
        {captured.blackCaptured.map((t, i) => {
          const col = Math.floor(i / 8);
          const row = i % 8;
          return (
            <ChessPiece3D
              key={`cap-w-${i}-${t}`}
              id={`cap-w-${i}-${t}`}
              type={t}
              color="w"
              square=""
              staticPosition={[5.35 + col * 0.62, -0.512, -2.8 + row * 0.78]}
              scale={0.78}
              geometryCache={geometryCache}
              material={whitePieceMat}
              accentMaterial={whiteAccentMat}
              brassMaterial={brassMat}
              feltMaterial={feltMat}
              isSelected={false}
              isInteractable={false}
              onSelect={() => {}}
            />
          );
        })}
      </group>

      <ContactShadows
        position={[0, 0.002, 0]}
        opacity={0.5}
        scale={11}
        blur={1.5}
        far={3.2}
        resolution={512}
        color="#070504"
      />

      <CameraRig
        orientation={playerOrientation}
        viewMode={viewMode}
        resetCounter={resetCounter}
      />
    </>
  );
};

export const ChessScene = React.forwardRef<ChessSceneHandle, ChessSceneProps>((props, ref) => {
  const [resetCounter, setResetCounter] = React.useState(0);

  useImperativeHandle(ref, () => ({
    resetView: () => setResetCounter((c) => c + 1),
  }));

  const initialPose = getCameraPose(props.playerOrientation, props.viewMode);

  return (
    <div className="absolute inset-0 w-full h-full">
      <Canvas
        shadows="percentage"
        dpr={[1, 2]}
        camera={{
          position: [initialPose.position.x, initialPose.position.y, initialPose.position.z],
          fov: 38,
          near: 0.1,
          far: 60,
        }}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.07,
          powerPreference: 'high-performance',
        }}
      >
        <InnerScene {...props} resetCounter={resetCounter} />
      </Canvas>
    </div>
  );
});

ChessScene.displayName = 'ChessScene';
