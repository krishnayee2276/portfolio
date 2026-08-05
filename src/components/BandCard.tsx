"use client";

import * as THREE from "three";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";

import { Canvas, useFrame, useThree } from "@react-three/fiber";

import { Environment, Lightformer, RoundedBox, useTexture } from "@react-three/drei";

import {
  BallCollider,
  CuboidCollider,
  Physics,
  RigidBody,
  useRopeJoint,
  useSphericalJoint,
} from "@react-three/rapier";

const TEXTURE_PATH = "/assets/krish.png";

useTexture.preload(TEXTURE_PATH);

export default function BandCard() {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  return (
    <div className="absolute inset-0 w-full h-full" style={{ pointerEvents: "none" }}>
      <Suspense fallback={null}>
        <Canvas
          gl={{ alpha: true, antialias: true }}
          dpr={[1, 2]}
          camera={{
            position: isMobile ? [0, 0, 15] : [0, 0, 13],
            fov: isMobile ? 32 : 25,
          }}
          style={{
            background: "transparent",
            width: "100%",
            height: "100%",
            pointerEvents: "auto",
            touchAction: "none",
          }}
        >
          <ambientLight intensity={1.5} />

          <Physics interpolate gravity={[0, -25, 0]} timeStep={1 / 60}>
            <Band isMobile={isMobile} />
          </Physics>

          <Environment blur={0.75}>
            <Lightformer
              intensity={2}
              color="white"
              position={[0, -1, 5]}
              rotation={[0, 0, Math.PI / 3]}
              scale={[100, 0.1, 1]}
            />
            <Lightformer
              intensity={3}
              color="white"
              position={[-1, -1, 1]}
              rotation={[0, 0, Math.PI / 3]}
              scale={[100, 0.1, 1]}
            />
            <Lightformer
              intensity={3}
              color="white"
              position={[1, 1, 1]}
              rotation={[0, 0, Math.PI / 3]}
              scale={[100, 0.1, 1]}
            />
            <Lightformer
              intensity={10}
              color="white"
              position={[-10, 0, 14]}
              rotation={[0, Math.PI / 2, Math.PI / 3]}
              scale={[100, 10, 1]}
            />
          </Environment>
        </Canvas>
      </Suspense>
    </div>
  );
}

function Band({
  isMobile,
  maxSpeed = 50,
  minSpeed = 10,
}: {
  isMobile: boolean;
  maxSpeed?: number;
  minSpeed?: number;
}) {
  const bandRopeGeomRef = useRef<THREE.BufferGeometry | null>(null);
  const bandRopeMeshRef = useRef<THREE.Mesh | null>(null);

  const fixed = useRef<any>(null);
  const j1 = useRef<any>(null);
  const j2 = useRef<any>(null);
  const j3 = useRef<any>(null);
  const card = useRef<any>(null);

  const ropeGeom = useMemo(() => new THREE.BufferGeometry(), []);
  const vec = new THREE.Vector3();
  const ang = new THREE.Vector3();
  const rot = new THREE.Vector3();
  const dir = new THREE.Vector3();

  const segmentProps: any = {
    type: "dynamic",
    canSleep: true,
    colliders: false,
    angularDamping: 4,
    linearDamping: 4,
  };

// ── Texture (used ONLY on the front image plane) ─────────────────────────
  // `flipY: true` keeps the original upright orientation. The source file
  // (krish.png) stores the face in its top rows, so a vertical flip maps the
  // top of the image to the top of the plane (no horizontal mirror, no crop).
  const texture = useTexture(TEXTURE_PATH);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = true;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.repeat.set(1, 1);
  texture.offset.set(0, 0);
  texture.rotation = 0;

  const { width, height } = useThree((state) => state.size);

  const [curve] = useState(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(),
        new THREE.Vector3(),
        new THREE.Vector3(),
        new THREE.Vector3(),
      ])
  );

  const [dragged, drag] = useState<any>(null);
  const [hovered, hover] = useState(false);

  const canDrag = true;

  // ── Rope physics constraints (UNCHANGED) ─────────────────────────────────
  useRopeJoint(fixed, j1, [[0, 0, 0], [0, 0, 0], 1] as any);
  useRopeJoint(j1, j2, [[0, 0, 0], [0, 0, 0], 1] as any);
  useRopeJoint(j2, j3, [[0, 0, 0], [0, 0, 0], 1] as any);

  // Rope socket -> card (UNCHANGED)
  useSphericalJoint(j3, card, [[0, 0, 0], [0, 1.45, 0]] as any);

  useEffect(() => {
    if (hovered && canDrag) {
      document.body.style.cursor = dragged ? "grabbing" : "grab";

      return () => {
        document.body.style.cursor = "auto";
      };
    }
  }, [hovered, dragged]);

  // ── Rope visuals (thin black leather-like strip) ─────────────────────────
  const ropeMaterial = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color("#050505"),
        roughness: 0.65,
        metalness: 0.05,
        clearcoat: 0.25,
        clearcoatRoughness: 0.35,
        emissive: new THREE.Color("#000000"),
      }),
    []
  );

  const ropeSegmentCount = 48;
  const ropeTubeRadius = 0.028;

  useEffect(() => {
    const points = curve.getPoints(ropeSegmentCount);
    const tubeGeom = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(points),
      ropeSegmentCount,
      ropeTubeRadius,
      8,
      false
    );

    bandRopeGeomRef.current = tubeGeom;
    bandRopeMeshRef.current?.geometry?.dispose?.();
    bandRopeMeshRef.current = null;
  }, []);

  useFrame((state, delta) => {
    // Dragging physics (UNCHANGED)
    if (dragged !== null && card.current && canDrag) {
      vec.set(state.pointer.x, state.pointer.y, 0.5).unproject(state.camera);

      dir.copy(vec).sub(state.camera.position).normalize();

      vec.add(dir.multiplyScalar(state.camera.position.length()));

      [card, j1, j2, j3, fixed].forEach((r) => r.current?.wakeUp());

      const newX = vec.x - dragged.x;
      let newY = vec.y - dragged.y;
      const newZ = 0;

      if (isMobile) vec.multiplyScalar(0.92);

      const limit = isMobile ? -0.05 : -0.2;
      if (state.pointer.y < limit) {
        newY = card.current.translation().y;
      }

      card.current.setNextKinematicTranslation({ x: newX, y: newY, z: newZ });
    }

    // Update interpolation, rope curve and card angular damping (UNCHANGED)
    if (fixed.current && j1.current && j2.current && j3.current && card.current) {
      [j1, j2].forEach((ref) => {
        if (!ref.current.lerped) {
          ref.current.lerped = new THREE.Vector3().copy(ref.current.translation());
        }

        const d = Math.max(
          0.1,
          Math.min(1, ref.current.lerped.distanceTo(ref.current.translation()))
        );

        ref.current.lerped.lerp(
          ref.current.translation(),
          delta * (minSpeed + d * (maxSpeed - minSpeed))
        );
      });

      curve.points[0].copy(j3.current.translation());
      curve.points[1].copy(j2.current.lerped);
      curve.points[2].copy(j1.current.lerped);
      curve.points[3].copy(fixed.current.translation());

      ang.copy(card.current.angvel());
      rot.copy(card.current.rotation());

      card.current.setAngvel({ x: ang.x, y: ang.y - rot.y * 0.25, z: ang.z });

      // Update rope visuals from the same curve (no physics change)
      if (bandRopeMeshRef.current) {
        const pts = curve.getPoints(ropeSegmentCount);
        const newCurve = new THREE.CatmullRomCurve3(pts);

        const newGeom = new THREE.TubeGeometry(
          newCurve,
          ropeSegmentCount,
          ropeTubeRadius,
          8,
          false
        );

        const old = bandRopeMeshRef.current.geometry;
        bandRopeMeshRef.current.geometry = newGeom;
        old.dispose?.();
      }
    }
  });

  curve.curveType = "chordal";

  // ── Card dimensions (same portrait ID-badge proportions as original) ─────
  const cardWidth = 0.8;
  const cardHeight = 1.125;
  const cardRadius = 0.06;
  const cardDepth = 0.07;

  // ── Card materials ───────────────────────────────────────────────────────
  // Dark grey plastic body with a subtle clearcoat.
  const plasticMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color("#2a2a2a"),
        roughness: 0.55,
        metalness: 0.08,
      }),
    []
  );

  // Slightly darker, larger rim gives the "darker edges / bevel" look.
  const edgeMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color("#141414"),
        roughness: 0.6,
        metalness: 0.1,
      }),
    []
  );

  // Realistic silver metal ring.
  const ringMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color("#c8c8c8"),
        roughness: 0.25,
        metalness: 0.9,
      }),
    []
  );

  // Thin black leather strap.
  const strapMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color("#0a0a0a"),
        roughness: 0.7,
        metalness: 0.05,
      }),
    []
  );

  // Front image plane preserves the texture's aspect ratio (contain), so the
  // image is never stretched, cropped or repeated.
  const frontPlane = useMemo(() => {
    const img = texture.image as HTMLImageElement | undefined;
    const imgAspect =
      img && img.width && img.height ? img.width / img.height : cardWidth / cardHeight;

    const faceAspect = cardWidth / cardHeight;

    let pw = cardWidth;
    let ph = cardHeight;

    if (imgAspect > faceAspect) {
      // image is relatively wider than the face -> constrain by width
      ph = cardWidth / imgAspect;
    } else {
      // image is relatively taller than the face -> constrain by height
      pw = cardHeight * imgAspect;
    }

    // Keep a tiny inset so the image never touches the rounded edges.
    const inset = 0.02;
    return { width: pw * (1 - inset), height: ph * (1 - inset) };
  }, [texture]);

  // Soft fake shadow: purely visual, follows the card (original behavior).
  const shadowRef = useRef<THREE.Mesh | null>(null);

  useFrame(() => {
    if (!shadowRef.current || !card.current) return;
    const t = card.current.translation();

    shadowRef.current.position.set(t.x, t.y - 0.62, t.z);
    shadowRef.current.scale.set(1.05, 1.0, 1.0);
  });

  // Ring sits exactly at the rope attachment point (joint anchor [0,1.45,0]).
  const ringY = 1.45;
  const ringRadius = 0.085;
  const ringTube = 0.02;
  const cardTopY = cardHeight / 2;
  const strapTop = ringY - ringRadius;
  const strapHeight = Math.max(0.12, strapTop - cardTopY);
  const strapCenterY = cardTopY + strapHeight / 2;

  return (
    <>
      <group position={isMobile ? [1.2, 3, 0] : [3, 4, 0]}>
        <RigidBody ref={fixed} {...segmentProps} type="fixed" />

        <RigidBody position={[0.5, 0, 0]} ref={j1} {...segmentProps}>
          <BallCollider args={[0.1]} />
        </RigidBody>

        <RigidBody position={[1, 0, 0]} ref={j2} {...segmentProps}>
          <BallCollider args={[0.1]} />
        </RigidBody>

        <RigidBody position={[1.5, 0, 0]} ref={j3} {...segmentProps}>
          <BallCollider args={[0.1]} />
        </RigidBody>

        <RigidBody
          position={[2, 0, 0]}
          ref={card}
          {...segmentProps}
          type={dragged ? "kinematicPosition" : "dynamic"}
        >
          <CuboidCollider args={[cardWidth, cardHeight, 0.01]} />

          <group
            scale={isMobile ? 1.7 : 2.25}
            position={[0, -1.2, -0.05]}
            onPointerOver={() => canDrag && hover(true)}
            onPointerOut={() => canDrag && hover(false)}
            onPointerUp={(e: any) => {
              if (!canDrag) return;
              e.stopPropagation();
              e.target.releasePointerCapture(e.pointerId);
              drag(false);
            }}
            onPointerDown={(e: any) => {
              if (!canDrag) return;
              e.target.setPointerCapture(e.pointerId);
              drag(new THREE.Vector3().copy(e.point).sub(vec.copy(card.current.translation())));
            }}
          >
            {/* ── Soft fake shadow under the card ── */}
            <mesh ref={shadowRef} position={[0, -0.58, 0]}>
              <planeGeometry args={[1.15, 0.85]} />
              <meshBasicMaterial color="#000000" transparent opacity={0.28} />
            </mesh>

            {/* ── Metal ring (top hanging point) ── */}
            <mesh position={[0, ringY, 0]}>
              <torusGeometry args={[ringRadius, ringTube, 16, 40]} />
              <primitive object={ringMaterial} attach="material" />
            </mesh>

            {/* ── Leather strap (ring -> card top edge) ── */}
            <mesh position={[0, strapCenterY, 0]}>
              <boxGeometry args={[0.09, strapHeight, 0.025]} />
              <primitive object={strapMaterial} attach="material" />
            </mesh>

            {/* ── Card body (RoundedBox, dark grey plastic) ── */}
            <group position={[0, 0, 0.02]}>
              {/* Darker edge rim (slightly larger, behind) */}
              <RoundedBox
                args={[cardWidth + 0.02, cardHeight + 0.02, cardDepth]}
                radius={cardRadius + 0.012}
                smoothness={5}
                position={[0, 0, -0.004]}
              >
                <primitive object={edgeMaterial} attach="material" />
              </RoundedBox>

              {/* Main card body */}
              <RoundedBox
                args={[cardWidth, cardHeight, cardDepth]}
                radius={cardRadius}
                smoothness={5}
                position={[0, 0, 0]}
              >
                <primitive object={plasticMaterial} attach="material" />
              </RoundedBox>

{/* ── Front image plane (ONLY this uses krish.png) ── */}
              {/* Unlit basic material so the photo keeps its exact original
                  colors/brightness from the source file — unaffected by the
                  scene lights (fixes the over-bright face). No filters,
                  no contrast/sharpen changes, no crop. */}
              <mesh position={[0, 0, cardDepth / 2 + 0.004]}>
                <planeGeometry args={[frontPlane.width, frontPlane.height]} />
                <meshBasicMaterial map={texture} toneMapped={false} />
              </mesh>
            </group>
          </group>
        </RigidBody>
      </group>

      {/* Rope visuals (thin black leather-like strip) */}
      <mesh ref={bandRopeMeshRef} geometry={ropeGeom} material={ropeMaterial} />

      {/* `width`/`height` kept for parity with original (no-op) */}
      <mesh visible={false} scale={[width, height, 1]} />
    </>
  );
}
