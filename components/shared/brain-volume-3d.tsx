"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { MeshSurfaces, SurfaceMesh } from "@/server-states/services/neurovox";
import type { OverlayLayerState, TumorRegionKey } from "@/server-states/store/workspace-store";

interface BrainVolume3DProps {
  brainPoints: readonly (readonly number[])[];
  wtPoints: readonly (readonly number[])[];
  tcPoints: readonly (readonly number[])[];
  etPoints: readonly (readonly number[])[];
  surfaces?: MeshSurfaces;
  meshOpacity: number;
  overlays: Record<TumorRegionKey, OverlayLayerState>;
  interactionMode: "rotate" | "pan" | "zoom";
  resetCounter: number;
}

function buildPointCloud(
  points: readonly (readonly number[])[],
  colorHex: number,
  size: number,
  opacity: number
): THREE.Points {
  const geometry = new THREE.BufferGeometry();
  const flat = new Float32Array(points.length * 3);
  for (let i = 0; i < points.length; i += 1) {
    const pt = points[i];
    flat[i * 3] = pt?.[0] ?? 0;
    flat[i * 3 + 1] = pt?.[2] ?? 0;
    flat[i * 3 + 2] = pt?.[1] ?? 0;
  }
  geometry.setAttribute("position", new THREE.BufferAttribute(flat, 3));
  const material = new THREE.PointsMaterial({
    color: colorHex,
    size,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  return new THREE.Points(geometry, material);
}

function buildSurfaceMesh(
  surface: SurfaceMesh,
  options: {
    color: number;
    emissive: number;
    emissiveIntensity: number;
    opacity: number;
    shininess: number;
    depthWrite: boolean;
    renderOrder: number;
  }
): THREE.Mesh | null {
  if (surface.vertices.length < 9 || surface.indices.length < 3) return null;

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(surface.vertices, 3));
  geometry.setIndex(surface.indices);
  geometry.computeVertexNormals();

  const material = new THREE.MeshPhongMaterial({
    color: options.color,
    emissive: options.emissive,
    emissiveIntensity: options.emissiveIntensity,
    specular: 0xe2e8f0,
    shininess: options.shininess,
    transparent: true,
    opacity: options.opacity,
    depthWrite: options.depthWrite,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = options.renderOrder;
  return mesh;
}

export function BrainVolume3D({
  brainPoints,
  wtPoints,
  tcPoints,
  etPoints,
  surfaces,
  meshOpacity,
  overlays,
  interactionMode,
  resetCounter,
}: BrainVolume3DProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const groupRef = useRef<THREE.Group | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  const dragState = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      host.textContent = `3D Mesh Active (${brainPoints.length} vertices)`;
      return;
    }

    const width = Math.max(host.clientWidth, 280);
    const height = Math.max(host.clientHeight, 220);
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    host.innerHTML = "";
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 50);
    camera.position.set(0, 0.2, 2.75);
    cameraRef.current = camera;

    // Multi-point radiology studio lighting for translucent glass-brain depth
    scene.add(new THREE.AmbientLight(0xcbd5e1, 0.65));

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.15);
    keyLight.position.set(2.5, 3.0, 2.8);
    scene.add(keyLight);

    const rimCyan = new THREE.DirectionalLight(0x06b6d4, 0.85);
    rimCyan.position.set(-2.8, 1.2, -2.2);
    scene.add(rimCyan);

    const fillIndigo = new THREE.DirectionalLight(0x6366f1, 0.55);
    fillIndigo.position.set(1.5, -2.5, -1.8);
    scene.add(fillIndigo);

    const rootGroup = new THREE.Group();
    rootGroup.rotation.set(0.22, -0.58, 0);
    scene.add(rootGroup);
    groupRef.current = rootGroup;

    const hasSurfaces = Boolean(surfaces && surfaces.brain.vertices.length >= 9);

    if (hasSurfaces && surfaces) {
      // Smooth translucent Marching Cubes brain shell + subtle contour wireframe
      const brainMesh = buildSurfaceMesh(surfaces.brain, {
        color: 0x94a3b8,
        emissive: 0x1e293b,
        emissiveIntensity: 0.35,
        opacity: Math.max(0.08, (meshOpacity / 100) * 0.42),
        shininess: 95,
        depthWrite: false,
        renderOrder: 1,
      });
      if (brainMesh) {
        rootGroup.add(brainMesh);
        const wireMat = new THREE.MeshBasicMaterial({
          color: 0x64748b,
          wireframe: true,
          transparent: true,
          opacity: Math.max(0.03, (meshOpacity / 100) * 0.12),
          depthWrite: false,
        });
        const wireMesh = new THREE.Mesh(brainMesh.geometry, wireMat);
        wireMesh.renderOrder = 2;
        rootGroup.add(wireMesh);
      }

      // Nested glowing tumor sub-region surfaces (ET innermost -> TC -> WT outer halo)
      if (overlays.et.visible) {
        const etMesh = buildSurfaceMesh(surfaces.et, {
          color: 0xf43f5e,
          emissive: 0xe11d48,
          emissiveIntensity: 0.75,
          opacity: Math.max(0.25, (overlays.et.opacity / 100) * 0.92),
          shininess: 80,
          depthWrite: true,
          renderOrder: 5,
        });
        if (etMesh) rootGroup.add(etMesh);
      }

      if (overlays.tc.visible) {
        const tcMesh = buildSurfaceMesh(surfaces.tc, {
          color: 0xf59e0b,
          emissive: 0xd97706,
          emissiveIntensity: 0.55,
          opacity: Math.max(0.18, (overlays.tc.opacity / 100) * 0.62),
          shininess: 70,
          depthWrite: false,
          renderOrder: 4,
        });
        if (tcMesh) rootGroup.add(tcMesh);
      }

      if (overlays.wt.visible) {
        const wtMesh = buildSurfaceMesh(surfaces.wt, {
          color: 0x06b6d4,
          emissive: 0x0891b2,
          emissiveIntensity: 0.45,
          opacity: Math.max(0.12, (overlays.wt.opacity / 100) * 0.42),
          shininess: 65,
          depthWrite: false,
          renderOrder: 3,
        });
        if (wtMesh) rootGroup.add(wtMesh);
      }
    } else {
      // Fallback point-cloud mode when only point coordinates are provided
      const shellCloud = buildPointCloud(
        brainPoints,
        0x94a3b8,
        0.042,
        Math.max(0.08, (meshOpacity / 100) * 0.55)
      );
      rootGroup.add(shellCloud);

      if (overlays.wt.visible && wtPoints.length > 0) {
        rootGroup.add(
          buildPointCloud(wtPoints, 0x06b6d4, 0.068, Math.max(0.15, overlays.wt.opacity / 100))
        );
      }
      if (overlays.tc.visible && tcPoints.length > 0) {
        rootGroup.add(
          buildPointCloud(tcPoints, 0xf59e0b, 0.078, Math.max(0.2, overlays.tc.opacity / 100))
        );
      }
      if (overlays.et.visible && etPoints.length > 0) {
        rootGroup.add(
          buildPointCloud(etPoints, 0xf43f5e, 0.09, Math.max(0.25, overlays.et.opacity / 100))
        );
      }
    }

    let animId = 0;
    const renderLoop = () => {
      if (!dragState.current.active) {
        rootGroup.rotation.y += 0.0025;
      }
      renderer.render(scene, camera);
      animId = window.requestAnimationFrame(renderLoop);
    };
    renderLoop();

    const onResize = () => {
      if (!host) return;
      const w = Math.max(host.clientWidth, 240);
      const h = Math.max(host.clientHeight, 200);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener("resize", onResize);
      renderer.dispose();
    };
  }, [brainPoints, wtPoints, tcPoints, etPoints, surfaces, meshOpacity, overlays]);

  useEffect(() => {
    if (groupRef.current) {
      groupRef.current.rotation.set(0.22, -0.58, 0);
      groupRef.current.position.set(0, 0, 0);
    }
    if (cameraRef.current) {
      cameraRef.current.position.set(0, 0.2, 2.75);
    }
  }, [resetCounter]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragState.current = { active: true, lastX: e.clientX, lastY: e.clientY };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState.current.active || !groupRef.current || !cameraRef.current) return;
    const dx = e.clientX - dragState.current.lastX;
    const dy = e.clientY - dragState.current.lastY;
    dragState.current.lastX = e.clientX;
    dragState.current.lastY = e.clientY;

    if (interactionMode === "rotate") {
      groupRef.current.rotation.y += dx * 0.01;
      groupRef.current.rotation.x += dy * 0.01;
    } else if (interactionMode === "pan") {
      groupRef.current.position.x += dx * 0.004;
      groupRef.current.position.y -= dy * 0.004;
    } else {
      cameraRef.current.position.z = Math.max(
        1.4,
        Math.min(5.2, cameraRef.current.position.z + dy * 0.012)
      );
    }
  };

  const handlePointerUp = () => {
    dragState.current.active = false;
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!cameraRef.current) return;
    cameraRef.current.position.z = Math.max(
      1.4,
      Math.min(5.2, cameraRef.current.position.z + e.deltaY * 0.002)
    );
  };

  return (
    <div
      ref={hostRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      onWheel={handleWheel}
      className="h-full w-full cursor-grab active:cursor-grabbing"
      aria-label="Interactive Three.js 3D volumetric brain and tumor segmentation mesh"
    />
  );
}
