import React, { useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { ChessBoard3D } from './ChessBoard3D';
import { ChessPiece3D } from './ChessPiece3D';
import { createChessTexturePack } from '../three/textures';
import { createStauntonGeometryCache } from '../three/stauntonGeometry';
import type { BoardPiece, CapturedPieces, LastMove, PieceColor } from '../types/chess';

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
  canInteractColor: (color: PieceColor) => boolean;
  onSquareClick: (square: string) => void;
}

const getCameraPose = (orientation: PieceColor) => {
  const zSign = orientation === 'w' ? 1 : -1;
  return {
    position: new THREE.Vector3(0, 9.6, 11.8 * zSign),
    target: new THREE.Vector3(0, -0.25, 0),
  };
};

interface InnerSceneProps extends ChessSceneProps {
  resetCounter: number;
}

const CameraRig: React.FC<{ orientation: PieceColor; resetCounter: number }> = ({
  orientation,
  resetCounter,
}) => {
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
    const pose = getCameraPose(orientation);
    transitionRef.current = {
      active: true,
      goalPos: pose.position,
      goalTarget: pose.target,
    };
  }, [orientation, resetCounter]);

  useFrame((_, delta) => {
    const tr = transitionRef.current;
    const ctrl = controlsRef.current;
    if (!tr.active || !ctrl) return;
    const alpha = 1 - Math.exp(-6.5 * Math.min(delta, 0.05));
    camera.position.lerp(tr.goalPos, alpha);
    ctrl.target.lerp(tr.goalTarget, alpha);
    ctrl.update();

    if (
      camera.position.distanceTo(tr.goalPos) < 0.03 &&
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
      enablePan={false}
      enableDamping
      dampingFactor={0.055}
      minDistance={5.2}
      maxDistance={22}
      minPolarAngle={0.18}
      maxPolarAngle={Math.PI / 2 - 0.16}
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
  canInteractColor,
  onSquareClick,
  resetCounter,
}) => {
  const textures = useMemo(() => createChessTexturePack(), []);
  const geometryCache = useMemo(() => createStauntonGeometryCache(), []);

  // Aged French Boxwood / Antique Ivory
  const whitePieceMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        map: textures.ivoryPiece.map,
        bumpMap: textures.ivoryPiece.bumpMap,
        bumpScale: 0.005,
        roughnessMap: textures.ivoryPiece.roughnessMap,
        roughness: 0.25,
        metalness: 0.02,
        clearcoat: 0.78,
        clearcoatRoughness: 0.16,
      }),
    [textures]
  );

  // Hand-rubbed Macassar Ebony
  const blackPieceMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        map: textures.ebonyPiece.map,
        bumpMap: textures.ebonyPiece.bumpMap,
        bumpScale: 0.007,
        roughnessMap: textures.ebonyPiece.roughnessMap,
        roughness: 0.24,
        metalness: 0.08,
        clearcoat: 0.9,
        clearcoatRoughness: 0.12,
      }),
    [textures]
  );

  const whiteAccentMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#6b5338', roughness: 0.48, metalness: 0.16 }),
    []
  );
  const blackAccentMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#c9a96e', roughness: 0.3, metalness: 0.8 }),
    []
  );
  const brassMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#c9a96e', roughness: 0.26, metalness: 0.9 }),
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
      <color attach="background" args={['#0d0b09']} />
      <fog attach="fog" args={['#0d0b09', 18, 36]} />

      {/* Natural Private-Study Three-Point Lighting */}
      <hemisphereLight args={['#ffefd9', '#1d1712', 0.36]} />

      {/* Primary Window Sunlight Key Light (warm golden hour, 2048x2048 crisp shadows) */}
      <directionalLight
        position={[7.5, 12.8, 6.2]}
        intensity={2.45}
        color="#ffefd4"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-7.5}
        shadow-camera-right={7.5}
        shadow-camera-top={7.5}
        shadow-camera-bottom={-7.5}
        shadow-camera-near={2}
        shadow-camera-far={30}
        shadow-bias={-0.0003}
        shadow-normalBias={0.025}
        shadow-radius={2.8}
      />

      {/* Cool North Sky Window Fill */}
      <directionalLight position={[-9.0, 8.0, -5.5]} intensity={0.85} color="#bfd2ec" />

      {/* Warm Brass Rim Light to sculpt ebony silhouettes */}
      <pointLight position={[0, 5.2, -9.5]} intensity={1.8} distance={24} color="#efd29b" />
      <pointLight position={[-6.5, 4.0, 8.5]} intensity={0.65} distance={18} color="#f5dfc0" />

      {/* Instant Zero-Network Procedural Studio Reflections */}
      <Environment resolution={256} frames={1} environmentIntensity={0.82}>
        {/* Overhead soft skylight diffuser */}
        <Lightformer
          form="rect"
          intensity={1.9}
          color="#fff4e0"
          position={[0, 10, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[14, 14, 1]}
        />
        {/* Side window highlight strip */}
        <Lightformer
          form="rect"
          intensity={2.6}
          color="#ffebd0"
          position={[10, 5, 4]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[10, 5, 1]}
        />
        {/* Cool fill window */}
        <Lightformer
          form="rect"
          intensity={1.2}
          color="#c7d8ef"
          position={[-10, 4, -3]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[10, 5, 1]}
        />
        {/* Warm rim strip */}
        <Lightformer
          form="ring"
          intensity={1.1}
          color="#e5c88c"
          position={[0, 3, -10]}
          scale={[6, 6, 1]}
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

      {/* Active Pieces on the Board */}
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

      {/* Captured Black Pieces resting on the leather desk mat (left side of White) */}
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

      {/* Captured White Pieces resting on the leather desk mat (right side of White) */}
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
        opacity={0.48}
        scale={11}
        blur={1.65}
        far={3.2}
        resolution={512}
        color="#080605"
      />

      <CameraRig orientation={playerOrientation} resetCounter={resetCounter} />
    </>
  );
};

export const ChessScene = React.forwardRef<ChessSceneHandle, ChessSceneProps>((props, ref) => {
  const [resetCounter, setResetCounter] = React.useState(0);

  useImperativeHandle(ref, () => ({
    resetView: () => setResetCounter((c) => c + 1),
  }));

  const initialPos = props.playerOrientation === 'w' ? [0, 9.6, 11.8] : [0, 9.6, -11.8];

  return (
    <div className="absolute inset-0 w-full h-full">
      <Canvas
        shadows="percentage"
        dpr={[1, 2]}
        camera={{ position: initialPos as [number, number, number], fov: 38, near: 0.1, far: 60 }}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.06,
          powerPreference: 'high-performance',
        }}
      >
        <InnerScene {...props} resetCounter={resetCounter} />
      </Canvas>
    </div>
  );
});

ChessScene.displayName = 'ChessScene';
