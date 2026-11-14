"use client";
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  Color, MeshStandardMaterial, Object3D, type DirectionalLight, type Fog, type FogExp2, type Group, type HemisphereLight,
  type InstancedMesh,
} from "three";
import { FOG, FOG_DENSITY, HEMI_GROUND, HEMI_INTENSITY, HEMI_SKY, MOTE, SKY, SUN, SUN_INTENSITY } from "../../game/palette";
import type { Quality } from "../../game/quality";
import { skyAt } from "../../game/sky";
import { buildWorld, disposeWorld } from "./scenery";

/** Clouds wrap round past this |x|. */
const CLOUD_SPAN = 42;
/** Pollen drifting up over the meadow (D921): this many specks, full quality only. */
const MOTES = 44;
const MOTE_TOP = 4.5;
const mote = new Object3D();

/**
 * The low-poly pastel world (D793, mockup card A): faceted grass, gem-cut and cone trees,
 * lavender rocks, five-sided snow-capped mountains and faceted clouds. No path, no flowers, no
 * butterflies. Built once per quality into a handful of merged, vertex-coloured meshes (a few
 * draw calls, not a hundred). The same seed every time, so the world never changes between runs.
 * The light follows the run's clock (`clock`, ms; D816): morning, then a golden afternoon, then
 * sunset for the last boss (skyAt). Sky, fog and the two lights change; the colours of the ground
 * and the props stay, lit differently. At full quality pollen drifts up through the air, so the
 * meadow is never quite still (D921).
 */
export function World({ quality, clock }: { quality: Quality; clock: () => number }) {
  const built = useMemo(() => buildWorld(quality), [quality]);
  useEffect(() => () => disposeWorld(built), [built]);

  const material = useMemo(() => new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }), []);
  useEffect(() => () => material.dispose(), [material]);

  const sunTarget = useMemo(() => new Object3D(), []);
  // Each speck: where it rises from, how fast, and its own sway. Fixed numbers, so no two loads differ.
  const motes = useMemo(() => Array.from({ length: MOTES }, (_, i) => {
    const r = (n: number) => { const x = Math.sin((i + 1) * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); };
    return { x: (r(1) - 0.5) * 26, z: -2.5 - r(2) * 20, y: r(3) * MOTE_TOP, rise: 0.12 + r(4) * 0.2, sway: 0.5 + r(5), ph: r(6) * 6.28, size: 0.02 + r(7) * 0.025 };
  }), []);
  const specks = useRef<InstancedMesh>(null);
  const clouds = useRef<Group>(null);
  const sun = useRef<DirectionalLight>(null);
  const hemi = useRef<HemisphereLight>(null);
  const scene = useThree((s) => s.scene);
  const full = quality === "full";

  // The sun's shadow covers the field and its edges (set here, where the projection can be updated).
  useEffect(() => {
    const light = sun.current;
    if (!light) return;
    const s = light.shadow;
    s.mapSize.set(1024, 1024);
    s.bias = -0.0004;
    s.normalBias = 0.03;
    s.radius = 3;
    Object.assign(s.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 60 });
    s.camera.updateProjectionMatrix();
  }, []);

  useFrame((state, delta) => {
    const light = skyAt(clock());
    if (scene.background instanceof Color) scene.background.setHex(light.sky);
    (scene.fog as Fog | FogExp2 | null)?.color.setHex(light.fog);
    if (sun.current) {
      sun.current.color.setHex(light.sun);
      sun.current.intensity = light.sunI;
    }
    if (hemi.current) {
      hemi.current.color.setHex(light.hemiSky);
      hemi.current.groundColor.setHex(light.hemiGround);
      hemi.current.intensity = light.hemiI;
    }
    const g = clouds.current;
    if (!g || !full) return; // lite (and reduced motion) keeps the clouds still
    const dt = Math.min(delta, 0.1);
    const im = specks.current;
    if (im) {
      const t = state.clock.elapsedTime;
      motes.forEach((m, i) => {
        m.y += m.rise * dt;
        if (m.y > MOTE_TOP) m.y -= MOTE_TOP;
        // Small near the ground and the top, so a speck never pops in or out.
        const edge = Math.min(1, m.y * 2, (MOTE_TOP - m.y) * 2);
        mote.position.set(m.x + Math.sin(t * m.sway + m.ph) * 0.35, 0.25 + m.y, m.z + Math.cos(t * m.sway * 0.7 + m.ph) * 0.25);
        mote.scale.setScalar(m.size * edge);
        mote.updateMatrix();
        im.setMatrixAt(i, mote.matrix);
      });
      im.instanceMatrix.needsUpdate = true;
    }
    g.children.forEach((c, i) => {
      const speed = built.clouds[i]?.speed ?? 0.2;
      c.position.x += speed * dt;
      if (c.position.x > CLOUD_SPAN) c.position.x -= CLOUD_SPAN * 2;
    });
  });

  return (
    <>
      <color attach="background" args={[SKY]} />
      <fogExp2 attach="fog" args={[FOG, FOG_DENSITY]} />
      <hemisphereLight ref={hemi} args={[HEMI_SKY, HEMI_GROUND, HEMI_INTENSITY]} />
      <primitive object={sunTarget} position={[0, 0, -10]} />
      <directionalLight ref={sun} position={[-8, 12, -4]} color={SUN} intensity={SUN_INTENSITY} target={sunTarget} castShadow={full} />
      <mesh geometry={built.ground} material={material} receiveShadow={full} />
      <mesh geometry={built.props} material={material} castShadow={full} receiveShadow={full} />
      <mesh geometry={built.mountains} material={material} />
      {full && (
        <instancedMesh ref={specks} args={[undefined, undefined, MOTES]} frustumCulled={false}>
          <icosahedronGeometry args={[1, 0]} />
          <meshBasicMaterial color={MOTE} transparent opacity={0.8} depthWrite={false} />
        </instancedMesh>
      )}
      <group ref={clouds}>
        {built.clouds.map((c, i) => (
          <mesh key={i} geometry={c.geometry} material={material} position={[c.x, c.y, c.z]} />
        ))}
      </group>
    </>
  );
}
