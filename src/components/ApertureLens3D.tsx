import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

interface ApertureLens3DProps {
  onOpened: () => void;
}

const BLADE_COUNT = 9;

function createLensEngravingTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#181C21';
    ctx.fillRect(0, 0, size, size);

    const cx = size / 2;
    const cy = size / 2;
    const r = size * 0.44;

    ctx.strokeStyle = 'rgba(233, 238, 242, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    // Subtle photographic aperture ticks & markings around bezel
    const marks = ['f/1.4', '2', '2.8', '4', '5.6', '8', '11', '16', '35mm', 'AAKSHA'];
    ctx.font = '600 22px "Instrument Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    marks.forEach((label, idx) => {
      const angle = (idx / marks.length) * Math.PI * 2 - Math.PI / 2;
      ctx.save();
      ctx.translate(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r);
      ctx.rotate(angle + Math.PI / 2);
      ctx.fillStyle = label === 'AAKSHA' ? '#D7262E' : 'rgba(233, 238, 242, 0.72)';
      ctx.fillText(label, 0, 0);
      ctx.restore();
    });
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

const StudioEnvironment: React.FC = () => {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    return () => {
      scene.environment = null;
      envTarget.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);

  return null;
};

const CameraLensAssembly: React.FC<{ onOpened: () => void }> = ({ onOpened }) => {
  const { gl } = useThree();
  const bladesGroupRef = useRef<THREE.Group | null>(null);
  const progressRef = useRef(0);
  const notifiedRef = useRef(false);
  const bladeRefs = useRef<(THREE.Mesh | null)[]>([]);

  // Curved beveled iris blade geometry
  const bladeGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.quadraticCurveTo(0.85, 0.25, 1.55, 0.02);
    shape.quadraticCurveTo(1.22, -0.52, 0.42, -0.78);
    shape.quadraticCurveTo(0.05, -0.45, 0, 0);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.032,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    });
    geo.computeVertexNormals();
    return geo;
  }, []);

  // Outer stepped machined lens bezel ring
  const bezelGeometry = useMemo(() => {
    const outerR = 2.68;
    const innerR = 1.96;
    const ringShape = new THREE.Shape();
    ringShape.absarc(0, 0, outerR, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
    ringShape.holes.push(hole);

    const geo = new THREE.ExtrudeGeometry(ringShape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.045,
      bevelSize: 0.04,
      bevelSegments: 3,
      curveSegments: 64,
    });
    geo.center();
    return geo;
  }, []);

  // Inner chamfered optical collar
  const innerCollarGeometry = useMemo(() => {
    const ringShape = new THREE.Shape();
    ringShape.absarc(0, 0, 2.02, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, 1.84, 0, Math.PI * 2, true);
    ringShape.holes.push(hole);

    const geo = new THREE.ExtrudeGeometry(ringShape, {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 2,
      curveSegments: 64,
    });
    geo.center();
    return geo;
  }, []);

  // Instanced knurled grip ribs along the outer barrel rim
  const knurlRef = useRef<THREE.InstancedMesh | null>(null);
  const knurlGeo = useMemo(() => new THREE.BoxGeometry(0.045, 0.14, 0.26), []);
  const KNURL_COUNT = 60;

  useEffect(() => {
    const mesh = knurlRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < KNURL_COUNT; i++) {
      const a = (i / KNURL_COUNT) * Math.PI * 2;
      dummy.position.set(Math.cos(a) * 2.68, Math.sin(a) * 2.68, -0.02);
      dummy.rotation.set(0, 0, a);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, []);

  const engravingTex = useMemo(
    () => createLensEngravingTexture(Math.min(8, gl.capabilities.getMaxAnisotropy())),
    [gl]
  );

  // Distinct PBR materials with >= 0.25 roughness variation
  const materials = useMemo(() => {
    return {
      barrel: new THREE.MeshStandardMaterial({
        color: '#1A1F24',
        metalness: 0.25,
        roughness: 0.72,
      }),
      collar: new THREE.MeshStandardMaterial({
        color: '#343C45',
        metalness: 0.88,
        roughness: 0.24,
      }),
      blade: new THREE.MeshStandardMaterial({
        color: '#252B31',
        metalness: 0.82,
        roughness: 0.34,
      }),
      redDot: new THREE.MeshStandardMaterial({
        color: '#D7262E',
        metalness: 0.1,
        roughness: 0.35,
      }),
      facePlate: new THREE.MeshStandardMaterial({
        map: engravingTex,
        metalness: 0.4,
        roughness: 0.45,
      }),
    };
  }, [engravingTex]);

  useEffect(() => {
    return () => {
      bladeGeometry.dispose();
      bezelGeometry.dispose();
      innerCollarGeometry.dispose();
      knurlGeo.dispose();
      engravingTex.dispose();
      Object.values(materials).forEach((m) => m.dispose());
    };
  }, [bladeGeometry, bezelGeometry, innerCollarGeometry, knurlGeo, engravingTex, materials]);

  useFrame((_state, delta) => {
    if (progressRef.current < 0.999) {
      progressRef.current = THREE.MathUtils.damp(progressRef.current, 1, 2.8, Math.min(delta, 0.05));
    }

    const p = progressRef.current;
    // Rotate each blade smoothly from closed (covering center) to tucked into outer bezel
    const closedAngle = -0.22;
    const openAngle = 1.06;
    const currentBladeRot = THREE.MathUtils.lerp(closedAngle, openAngle, p);

    for (let i = 0; i < BLADE_COUNT; i++) {
      const blade = bladeRefs.current[i];
      if (!blade) continue;
      const baseAngle = (i / BLADE_COUNT) * Math.PI * 2;
      const pivotR = 1.78;
      blade.position.set(
        Math.cos(baseAngle) * pivotR,
        Math.sin(baseAngle) * pivotR,
        0.04 + i * 0.003
      );
      blade.rotation.z = baseAngle + Math.PI * 0.62 + currentBladeRot;
    }

    if (bladesGroupRef.current) {
      bladesGroupRef.current.rotation.z = p * 0.14;
    }

    if (!notifiedRef.current && p > 0.78) {
      notifiedRef.current = true;
      onOpened();
    }
  });

  return (
    <group>
      {/* Outer machined barrel */}
      <mesh geometry={bezelGeometry} material={materials.barrel} position={[0, 0, 0.02]} />

      {/* Engraved front face ring */}
      <mesh position={[0, 0, 0.2]} material={materials.facePlate}>
        <ringGeometry args={[1.98, 2.58, 64]} />
      </mesh>

      {/* Inner brushed metal optical collar */}
      <mesh geometry={innerCollarGeometry} material={materials.collar} position={[0, 0, 0.12]} />

      {/* Red Leica-style mount index dot */}
      <mesh position={[0, 2.28, 0.22]} material={materials.redDot}>
        <sphereGeometry args={[0.075, 20, 20]} />
      </mesh>

      {/* Instanced grip knurling */}
      <instancedMesh
        ref={knurlRef}
        args={[knurlGeo, materials.barrel, KNURL_COUNT]}
        frustumCulled={false}
      />

      {/* 9 Interlocking iris aperture blades */}
      <group ref={bladesGroupRef}>
        {Array.from({ length: BLADE_COUNT }).map((_, i) => (
          <mesh
            key={i}
            ref={(el) => {
              bladeRefs.current[i] = el;
            }}
            geometry={bladeGeometry}
            material={materials.blade}
          />
        ))}
      </group>
    </group>
  );
};

const ApertureLens3D: React.FC<ApertureLens3DProps> = ({ onOpened }) => {
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 6.2], fov: 44 }}
      gl={{
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.12,
      }}
      className="h-full w-full"
    >
      <StudioEnvironment />
      <hemisphereLight args={['#dce8f5', '#2b2824', 0.9]} />
      <directionalLight position={[4, 5, 6]} intensity={1.9} color="#fff7eb" />
      <directionalLight position={[-4, -3, 3]} intensity={0.75} color="#c5d7ea" />
      <CameraLensAssembly onOpened={onOpened} />
    </Canvas>
  );
};

export default ApertureLens3D;
