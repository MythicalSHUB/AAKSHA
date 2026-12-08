import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface ApertureLens3DProps {
  scrollProgressRef: React.MutableRefObject<number>;
  mouseRef: React.MutableRefObject<{ x: number; y: number }>;
  portalMaskRef?: React.RefObject<HTMLDivElement | null>;
  portalContentRef?: React.RefObject<HTMLDivElement | null>;
  lensLayerRef?: React.RefObject<HTMLDivElement | null>;
  isVisible?: boolean;
  reducedMotion?: boolean;
  className?: string;
}

const BLADE_COUNT = 9;
const BEZEL_INNER_R = 1.46;
const PIVOT_RADIUS = 1.88;
const BEZEL_OUTER_R = 2.52;
const CLOSED_ANGLE = 0.84; // radians inward toward optical axis

/**
 * Generates an anodized aluminum engraved focal-length & aperture ring texture.
 * Bottom-arc engravings are oriented upright for clean optical legibility.
 */
function createEngravedRingTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;

  // Brushed dark gunmetal anodized base
  const baseGrad = ctx.createRadialGradient(cx, cy, size * 0.28, cx, cy, size * 0.5);
  baseGrad.addColorStop(0, '#0D1014');
  baseGrad.addColorStop(0.45, '#191E24');
  baseGrad.addColorStop(0.82, '#13171C');
  baseGrad.addColorStop(1, '#090C0F');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle concentric lathe micro-grooves
  for (let r = size * 0.285; r < size * 0.495; r += 2.2) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = r % 4.4 < 2.2 ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Fine warm chamfer ring bordering the lens throat
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.305, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 217, 160, 0.28)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Outer machined step ring
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.472, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(238, 241, 244, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Precision aperture tick marks around the barrel face
  const tickCount = 72;
  for (let i = 0; i < tickCount; i++) {
    const a = (i / tickCount) * Math.PI * 2;
    const isMajor = i % 6 === 0;
    const r0 = size * (isMajor ? 0.33 : 0.344);
    const r1 = size * 0.365;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.strokeStyle = isMajor ? 'rgba(238, 241, 244, 0.52)' : 'rgba(238, 241, 244, 0.2)';
    ctx.lineWidth = isMajor ? 2 : 1;
    ctx.stroke();
  }

  const drawArcText = (
    label: string,
    centerAngleDeg: number,
    color: string,
    sizePx: number,
    flipBottom = false
  ) => {
    const textRadius = size * 0.415;
    const chars = label.split('');
    const charStep = (sizePx * 0.72) / textRadius;
    const totalArc = (chars.length - 1) * charStep;
    const baseRad = (centerAngleDeg * Math.PI) / 180;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `600 ${sizePx}px "Instrument Sans", system-ui, sans-serif`;
    ctx.fillStyle = color;

    chars.forEach((ch, idx) => {
      const offset = flipBottom
        ? totalArc / 2 - idx * charStep
        : -totalArc / 2 + idx * charStep;
      const a = baseRad + offset;
      ctx.save();
      ctx.translate(cx + Math.cos(a) * textRadius, cy + Math.sin(a) * textRadius);
      ctx.rotate(flipBottom ? a - Math.PI / 2 : a + Math.PI / 2);
      ctx.fillText(ch, 0, 0);
      ctx.restore();
    });
  };

  // Top arc markings
  drawArcText('AAKSHA  OPTIK  1:1.4 / 50mm', -90, '#EEF1F4', 20, false);
  drawArcText('24', -150, '#FFD9A0', 18, false);
  drawArcText('35', -132, '#EEF1F4', 18, false);
  drawArcText('50', -114, '#E5383B', 19, false);
  drawArcText('85mm', -46, '#EEF1F4', 18, false);

  // Bottom arc f-stop scale (upright for clean legibility)
  drawArcText('f/1.4   2.8   5.6   11   16', 90, '#C7D0D9', 18, true);

  // Red alignment index dot at top
  ctx.beginPath();
  ctx.arc(cx, cy - size * 0.456, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#E5383B';
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates an iris leaf in pivot-local coordinates (pivot at (0,0), lens center at (-PIVOT_RADIUS, 0)).
 * - At rot.z = 0 (open): every vertex sits strictly inside r in [1.54, 2.48] — 100% hidden
 *   behind BEZEL_INNER_R (1.46) and 100% contained inside BEZEL_OUTER_R (2.52).
 * - At rot.z = +CLOSED_ANGLE: every vertex stays r <= 2.47 < 2.52 while densely overlapping
 *   across the entire r <= 1.46 throat with zero perimeter gaps.
 */
function createIrisBladeGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const rInner = 1.54;
  const rOuter = 2.48;
  const tStart = -0.08;
  const tEnd = 1.24;
  const steps = 20;

  for (let i = 0; i <= steps; i++) {
    const t = tStart + ((tEnd - tStart) * i) / steps;
    const x = rInner * Math.cos(t) - PIVOT_RADIUS;
    const y = rInner * Math.sin(t);
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }

  for (let i = steps; i >= 0; i--) {
    const t = tStart + ((tEnd - tStart) * i) / steps;
    const x = rOuter * Math.cos(t) - PIVOT_RADIUS;
    const y = rOuter * Math.sin(t);
    shape.lineTo(x, y);
  }
  shape.closePath();

  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.0025,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
}

const StudioEnvironment: React.FC = () => {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.72;

    return () => {
      scene.environment = null;
      envTarget.dispose();
      roomEnv.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);

  return null;
};

interface LensAssemblyProps {
  scrollProgressRef: React.MutableRefObject<number>;
  mouseRef: React.MutableRefObject<{ x: number; y: number }>;
  portalMaskRef?: React.RefObject<HTMLDivElement | null>;
  portalContentRef?: React.RefObject<HTMLDivElement | null>;
  lensLayerRef?: React.RefObject<HTMLDivElement | null>;
  reducedMotion: boolean;
}

const TAN_HALF_FOV = Math.tan((38 * Math.PI) / 360);
const IRIS_INNER_R = 1.54;

const LensAssembly: React.FC<LensAssemblyProps> = ({
  scrollProgressRef,
  mouseRef,
  portalMaskRef,
  portalContentRef,
  lensLayerRef,
  reducedMotion,
}) => {
  const { camera, size } = useThree();
  const rootGroupRef = useRef<THREE.Group | null>(null);
  const bladeRefs = useRef<(THREE.Group | null)[]>([]);
  const knurlRef = useRef<THREE.InstancedMesh | null>(null);

  const smoothScrollRef = useRef<number>(reducedMotion ? 0.65 : 0);
  const smoothTiltRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const resources = useMemo(() => {
    const bladeGeom = createIrisBladeGeometry();
    const engravedTex = createEngravedRingTexture();

    // Machined metallic outer lens barrel with stepped chamfered lip
    const lathePts = [
      new THREE.Vector2(BEZEL_INNER_R, -1.55),
      new THREE.Vector2(BEZEL_OUTER_R + 0.14, -1.55),
      new THREE.Vector2(BEZEL_OUTER_R + 0.17, -1.1),
      new THREE.Vector2(BEZEL_OUTER_R + 0.13, -0.32),
      new THREE.Vector2(BEZEL_OUTER_R + 0.05, -0.22),
      new THREE.Vector2(BEZEL_OUTER_R + 0.05, 0.34),
      new THREE.Vector2(BEZEL_OUTER_R - 0.04, 0.42),
      new THREE.Vector2(BEZEL_INNER_R + 0.02, 0.42),
      new THREE.Vector2(BEZEL_INNER_R, 0.28),
      new THREE.Vector2(BEZEL_INNER_R, -1.55),
    ];
    const barrelGeom = new THREE.LatheGeometry(lathePts, 64);
    barrelGeom.rotateX(Math.PI / 2);

    // Front engraved ring disc (covers r = BEZEL_INNER_R .. BEZEL_OUTER_R)
    const faceRingGeom = new THREE.RingGeometry(BEZEL_INNER_R + 0.005, BEZEL_OUTER_R - 0.02, 72);
    const posAttr = faceRingGeom.attributes.position;
    const uvAttr = faceRingGeom.attributes.uv;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      uvAttr.setXY(i, x / (BEZEL_OUTER_R * 2) + 0.5, y / (BEZEL_OUTER_R * 2) + 0.5);
    }
    uvAttr.needsUpdate = true;

    // Inner blackened aperture retaining ring (sits right in front of the blades so no outer blade edges ever leak)
    const shroudGeom = new THREE.RingGeometry(BEZEL_INNER_R, BEZEL_OUTER_R + 0.02, 64);

    // Warm metallic accent ring
    const accentRingGeom = new THREE.TorusGeometry(BEZEL_OUTER_R + 0.045, 0.02, 16, 72);

    // Subtle multi-coated optical glass meniscus
    const glassGeom = new THREE.SphereGeometry(
      BEZEL_INNER_R * 1.44,
      48,
      24,
      0,
      Math.PI * 2,
      0,
      0.72
    );
    glassGeom.rotateX(Math.PI / 2);

    const glassRimGeom = new THREE.TorusGeometry(BEZEL_INNER_R - 0.02, 0.014, 12, 64);
    const knurlGeom = new THREE.BoxGeometry(0.03, 0.038, 0.52);

    const barrelMat = new THREE.MeshStandardMaterial({
      color: '#171B20',
      metalness: 0.88,
      roughness: 0.3,
    });

    const shroudMat = new THREE.MeshStandardMaterial({
      color: '#0B0E11',
      metalness: 0.5,
      roughness: 0.7,
      side: THREE.DoubleSide,
    });

    const faceRingMat = new THREE.MeshStandardMaterial({
      map: engravedTex,
      metalness: 0.52,
      roughness: 0.42,
    });

    const accentRingMat = new THREE.MeshStandardMaterial({
      color: '#FFD9A0',
      metalness: 0.9,
      roughness: 0.24,
    });

    // Satin-black anodized steel iris blades (rich dark sheen, not flat grey)
    const bladeMat = new THREE.MeshStandardMaterial({
      color: '#12161B',
      metalness: 0.62,
      roughness: 0.38,
      side: THREE.DoubleSide,
    });

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#D6EBFF',
      transparent: true,
      opacity: 0.09,
      roughness: 0.05,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      reflectivity: 0.92,
      depthWrite: false,
      side: THREE.FrontSide,
    });

    const glassRimMat = new THREE.MeshStandardMaterial({
      color: '#FFD9A0',
      emissive: '#FFD9A0',
      emissiveIntensity: 0.22,
      transparent: true,
      opacity: 0.26,
      roughness: 0.15,
      metalness: 0.8,
      depthWrite: false,
    });

    const knurlMat = new THREE.MeshStandardMaterial({
      color: '#11151A',
      metalness: 0.8,
      roughness: 0.4,
    });

    return {
      bladeGeom,
      engravedTex,
      barrelGeom,
      faceRingGeom,
      shroudGeom,
      accentRingGeom,
      glassGeom,
      glassRimGeom,
      knurlGeom,
      barrelMat,
      shroudMat,
      faceRingMat,
      accentRingMat,
      bladeMat,
      glassMat,
      glassRimMat,
      knurlMat,
    };
  }, []);

  useEffect(() => {
    const mesh = knurlRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const count = 96;
    const radius = BEZEL_OUTER_R + 0.145;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      dummy.position.set(Math.cos(a) * radius, Math.sin(a) * radius, -0.72);
      dummy.rotation.set(0, 0, a);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, []);

  useEffect(() => {
    return () => {
      resources.bladeGeom.dispose();
      resources.engravedTex.dispose();
      resources.barrelGeom.dispose();
      resources.faceRingGeom.dispose();
      resources.shroudGeom.dispose();
      resources.accentRingGeom.dispose();
      resources.glassGeom.dispose();
      resources.glassRimGeom.dispose();
      resources.knurlGeom.dispose();
      resources.barrelMat.dispose();
      resources.shroudMat.dispose();
      resources.faceRingMat.dispose();
      resources.accentRingMat.dispose();
      resources.bladeMat.dispose();
      resources.glassMat.dispose();
      resources.glassRimMat.dispose();
      resources.knurlMat.dispose();
    };
  }, [resources]);

  useEffect(() => {
    if (!reducedMotion) return;
    bladeRefs.current.forEach((b) => {
      if (b) b.rotation.z = 0;
    });
    camera.position.set(0, 0, 11.2);
    camera.lookAt(0, 0, 0);
  }, [camera, reducedMotion]);

  useFrame((_state, delta) => {
    const dt = Math.min(delta, 0.05);
    const targetScroll = reducedMotion
      ? 1
      : THREE.MathUtils.clamp(scrollProgressRef.current, 0, 1);

    const lerpAlpha = 1 - Math.exp(-16 * dt);
    smoothScrollRef.current = THREE.MathUtils.lerp(smoothScrollRef.current, targetScroll, lerpAlpha);
    const p = smoothScrollRef.current;

    // Phase 1 (0.0 -> 0.56): scrub aperture from closed (0) to 100% open behind bezel (1)
    const openT = THREE.MathUtils.clamp(p / 0.56, 0, 1);
    const easedOpen = 1 - Math.pow(1 - openT, 2.1);
    const bladeAngle = (1 - easedOpen) * CLOSED_ANGLE;

    for (let i = 0; i < BLADE_COUNT; i++) {
      const bladeGroup = bladeRefs.current[i];
      if (bladeGroup) {
        bladeGroup.rotation.z = bladeAngle;
      }
    }

    // Phase 2 (0.56 -> 1.0): exponential cinema dolly straight through the wide-open lens barrel
    const pushT = THREE.MathUtils.clamp((p - 0.56) / 0.44, 0, 1);
    const easedPush = pushT * pushT * (3 - 2 * pushT);
    const zCam = 11.2 * Math.pow(0.115, easedPush);
    camera.position.z = zCam;

    // Subtle damped mouse tilt (eases to dead-center before flying through barrel)
    const tiltFactor = 1 - easedPush * 0.98;
    const targetTiltX = -mouseRef.current.y * 0.12 * tiltFactor;
    const targetTiltY = mouseRef.current.x * 0.14 * tiltFactor;

    const tiltAlpha = 1 - Math.exp(-7 * dt);
    smoothTiltRef.current.x = THREE.MathUtils.lerp(smoothTiltRef.current.x, targetTiltX, tiltAlpha);
    smoothTiltRef.current.y = THREE.MathUtils.lerp(smoothTiltRef.current.y, targetTiltY, tiltAlpha);

    const lensY = THREE.MathUtils.lerp(-0.42, 0, easedOpen);

    if (rootGroupRef.current) {
      rootGroupRef.current.position.y = lensY;
      rootGroupRef.current.rotation.x = smoothTiltRef.current.x;
      rootGroupRef.current.rotation.y = smoothTiltRef.current.y;
      rootGroupRef.current.rotation.z = easedOpen * 0.08;
    }

    // Exact perspective projection lock: keeps the DOM clip-path circle pixel-locked
    // to the inner edge of the 9 iris blades and the r=1.46 lens throat on every single frame!
    const maskEl = portalMaskRef?.current;
    if (maskEl) {
      if (reducedMotion || pushT >= 0.96) {
        maskEl.style.clipPath = 'none';
        maskEl.style.setProperty('-webkit-clip-path', 'none');
      } else {
        const halfH = Math.max(1, size.height * 0.5);
        const halfW = Math.max(1, size.width * 0.5);
        const maxDiag = Math.hypot(halfW, halfH) + 12;

        // Exact closed-form world radius of the open hole inside the 9 rotating iris blades
        const rBladeWorld = Math.max(0, IRIS_INNER_R - 2 * PIVOT_RADIUS * Math.sin(bladeAngle * 0.5));
        const dIris = Math.max(0.12, zCam + 0.06);
        const rIrisPx = (rBladeWorld / (dIris * TAN_HALF_FOV)) * halfH;

        // Front bezel inner lip sits at z = +0.42 with radius BEZEL_INNER_R (1.46)
        const dBezel = Math.max(0.12, zCam - 0.42);
        const rBezelPx = ((BEZEL_INNER_R - 0.01) / (dBezel * TAN_HALF_FOV)) * halfH;

        const rPx = Math.min(rIrisPx, rBezelPx);
        const centerYPx = halfH - (lensY / (dIris * TAN_HALF_FOV)) * halfH;

        if (rPx >= maxDiag) {
          maskEl.style.clipPath = 'none';
          maskEl.style.setProperty('-webkit-clip-path', 'none');
        } else {
          const clip = `circle(${Math.max(0, rPx).toFixed(1)}px at 50% ${centerYPx.toFixed(1)}px)`;
          maskEl.style.clipPath = clip;
          maskEl.style.setProperty('-webkit-clip-path', clip);
        }
      }
    }

    const contentEl = portalContentRef?.current;
    if (contentEl) {
      const contentScale = reducedMotion ? 1 : 0.62 + easedOpen * 0.1 + easedPush * 0.28;
      contentEl.style.transform = `scale(${contentScale.toFixed(4)})`;
    }

    const layerEl = lensLayerRef?.current;
    if (layerEl) {
      const layerOpacity = reducedMotion ? 0 : 1 - THREE.MathUtils.clamp((pushT - 0.72) / 0.26, 0, 1);
      layerEl.style.opacity = layerOpacity.toFixed(3);
    }
  });

  return (
    <group ref={rootGroupRef} position={[0, -0.42, 0]}>
      {/* Main machined aluminum lens barrel */}
      <mesh geometry={resources.barrelGeom} material={resources.barrelMat} />

      {/* Engraved focal-length & aperture front ring */}
      <mesh
        geometry={resources.faceRingGeom}
        material={resources.faceRingMat}
        position={[0, 0, 0.425]}
      />

      {/* Opaque aperture chamber shroud sealing the blade pivot ring */}
      <mesh
        geometry={resources.shroudGeom}
        material={resources.shroudMat}
        position={[0, 0, 0.08]}
      />

      {/* Warm champagne metallic accent ring */}
      <mesh
        geometry={resources.accentRingGeom}
        material={resources.accentRingMat}
        position={[0, 0, 0.22]}
      />

      {/* Instanced knurling ridges on the focus grip */}
      <instancedMesh
        ref={knurlRef}
        args={[resources.knurlGeom, resources.knurlMat, 96]}
      />

      {/* 9 overlapping satin-black iris blades tucked cleanly behind the r = 1.46 shroud */}
      <group position={[0, 0, -0.06]}>
        {Array.from({ length: BLADE_COUNT }).map((_, i) => {
          const theta = (i / BLADE_COUNT) * Math.PI * 2;
          const px = Math.cos(theta) * PIVOT_RADIUS;
          const py = Math.sin(theta) * PIVOT_RADIUS;
          const pz = (i - 4) * 0.005;
          return (
            <group key={i} position={[px, py, pz]} rotation={[0, 0, theta]}>
              <group
                ref={(el) => {
                  bladeRefs.current[i] = el;
                }}
                rotation={[0, 0, reducedMotion ? 0 : CLOSED_ANGLE]}
              >
                <mesh
                  geometry={resources.bladeGeom}
                  material={resources.bladeMat}
                />
              </group>
            </group>
          );
        })}
      </group>

      {/* Subtle multi-coated optical glass front meniscus & warm specular rim */}
      <mesh
        geometry={resources.glassGeom}
        material={resources.glassMat}
        position={[0, 0, -1.62]}
      />
      <mesh
        geometry={resources.glassRimGeom}
        material={resources.glassRimMat}
        position={[0, 0, 0.31]}
      />
    </group>
  );
};

export const ApertureLens3D: React.FC<ApertureLens3DProps> = ({
  scrollProgressRef,
  mouseRef,
  portalMaskRef,
  portalContentRef,
  lensLayerRef,
  isVisible = true,
  reducedMotion = false,
  className = '',
}) => {
  return (
    <div className={`relative h-full w-full ${className}`}>
      <Canvas
        dpr={[1, 1.5]}
        frameloop={isVisible && !reducedMotion ? 'always' : 'demand'}
        camera={{ position: [0, 0, 11.2], fov: 38, near: 0.1, far: 50 }}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.0,
        }}
      >
        <StudioEnvironment />

        {/* Warm top key light + crisp optical rim highlights */}
        <directionalLight position={[2.4, 5.2, 6.0]} intensity={2.4} color="#FFD9A0" />
        <directionalLight position={[-4.5, -2.5, 4.0]} intensity={0.95} color="#A9CCF0" />
        <pointLight position={[0, 2.2, 4.2]} intensity={1.1} color="#FFD9A0" distance={12} />

        <LensAssembly
          scrollProgressRef={scrollProgressRef}
          mouseRef={mouseRef}
          portalMaskRef={portalMaskRef}
          portalContentRef={portalContentRef}
          lensLayerRef={lensLayerRef}
          reducedMotion={reducedMotion}
        />
      </Canvas>
    </div>
  );
};

export default ApertureLens3D;
