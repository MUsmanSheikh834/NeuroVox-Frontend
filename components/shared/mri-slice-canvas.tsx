"use client";

import { useEffect, useMemo, useRef } from "react";
import type {
  OverlayLayerState,
  SlicePlane,
  TumorRegionKey,
} from "@/server-states/store/workspace-store";

interface MriSliceCanvasProps {
  dimensions: readonly number[];
  primaryVolumeB64: string;
  secondaryVolumeB64?: string;
  maskB64?: string;
  plane: SlicePlane;
  normalizedSlice: number;
  mode?: "mri" | "heatmap";
  sideBySide?: boolean;
  overlays?: Record<TumorRegionKey, OverlayLayerState>;
  className?: string;
  ariaLabel: string;
}

function decodeBase64Bytes(b64: string): Uint8Array {
  if (!b64 || typeof window === "undefined") return new Uint8Array(0);
  try {
    const binary = window.atob(b64);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return new Uint8Array(0);
  }
}

function heatmapColor(val: number): [number, number, number] {
  const t = val / 255;
  if (t < 0.35) {
    const k = t / 0.35;
    return [Math.round(14 + 20 * k), Math.round(19 + 140 * k), Math.round(45 + 167 * k)];
  }
  if (t < 0.7) {
    const k = (t - 0.35) / 0.35;
    return [Math.round(34 + 211 * k), Math.round(159 - 1 * k), Math.round(212 - 201 * k)];
  }
  const k = (t - 0.7) / 0.3;
  return [244, Math.round(158 - 95 * k), Math.round(11 + 83 * k)];
}

export function MriSliceCanvas({
  dimensions,
  primaryVolumeB64,
  secondaryVolumeB64,
  maskB64,
  plane,
  normalizedSlice,
  mode = "mri",
  sideBySide = false,
  overlays,
  className = "",
  ariaLabel,
}: MriSliceCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const primaryBytes = useMemo(() => decodeBase64Bytes(primaryVolumeB64), [primaryVolumeB64]);
  const secondaryBytes = useMemo(
    () => decodeBase64Bytes(secondaryVolumeB64 ?? ""),
    [secondaryVolumeB64]
  );
  const maskBytes = useMemo(() => decodeBase64Bytes(maskB64 ?? ""), [maskB64]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const nx = dimensions[0] ?? 0;
    const ny = dimensions[1] ?? 0;
    const nz = dimensions[2] ?? 0;
    if (nx <= 0 || ny <= 0 || nz <= 0 || primaryBytes.length < nx * ny * nz) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = nx;
    let height = ny;
    if (plane === "coronal") {
      width = nx;
      height = nz;
    } else if (plane === "sagittal") {
      width = ny;
      height = nz;
    }

    canvas.width = width;
    canvas.height = height;
    const imgData = ctx.createImageData(width, height);
    const pixels = imgData.data;

    const idxAt = (x: number, y: number, z: number) => (x * ny + y) * nz + z;
    const clampedPos = Math.max(0, Math.min(1, normalizedSlice));

    const sliceX = Math.min(nx - 1, Math.max(0, Math.round(clampedPos * (nx - 1))));
    const sliceY = Math.min(ny - 1, Math.max(0, Math.round(clampedPos * (ny - 1))));
    const sliceZ = Math.min(nz - 1, Math.max(0, Math.round(clampedPos * (nz - 1))));

    for (let row = 0; row < height; row += 1) {
      for (let col = 0; col < width; col += 1) {
        let vx = col;
        let vy = height - 1 - row;
        let vz = sliceZ;

        if (plane === "coronal") {
          vx = col;
          vy = sliceY;
          vz = height - 1 - row;
        } else if (plane === "sagittal") {
          vx = sliceX;
          vy = col;
          vz = height - 1 - row;
        }

        const flatIdx = idxAt(vx, vy, vz);
        const useSecondary =
          sideBySide &&
          secondaryBytes.length === primaryBytes.length &&
          col >= Math.floor(width / 2);
        const intensity = (useSecondary ? secondaryBytes[flatIdx] : primaryBytes[flatIdx]) ?? 0;

        let r = intensity;
        let g = intensity;
        let b = intensity;

        if (mode === "heatmap") {
          [r, g, b] = heatmapColor(intensity);
        } else if (overlays && maskBytes.length === primaryBytes.length) {
          const label = maskBytes[flatIdx] ?? 0;
          if (label === 3 && overlays.et.visible) {
            const a = overlays.et.opacity / 100;
            r = Math.round(r * (1 - a) + 244 * a);
            g = Math.round(g * (1 - a) + 63 * a);
            b = Math.round(b * (1 - a) + 94 * a);
          } else if (label === 2 && overlays.tc.visible) {
            const a = overlays.tc.opacity / 100;
            r = Math.round(r * (1 - a) + 245 * a);
            g = Math.round(g * (1 - a) + 158 * a);
            b = Math.round(b * (1 - a) + 11 * a);
          } else if (label >= 1 && overlays.wt.visible) {
            const a = overlays.wt.opacity / 100;
            r = Math.round(r * (1 - a) + 6 * a);
            g = Math.round(g * (1 - a) + 182 * a);
            b = Math.round(b * (1 - a) + 212 * a);
          }
        }

        // Split-view divider line
        if (sideBySide && col === Math.floor(width / 2)) {
          r = 6;
          g = 182;
          b = 212;
        }

        const p = (row * width + col) * 4;
        pixels[p] = r;
        pixels[p + 1] = g;
        pixels[p + 2] = b;
        pixels[p + 3] = 255;
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }, [
    dimensions,
    primaryBytes,
    secondaryBytes,
    maskBytes,
    plane,
    normalizedSlice,
    mode,
    sideBySide,
    overlays,
  ]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={ariaLabel}
      style={{ imageRendering: "auto" }}
      className={`h-full w-full object-contain ${className}`}
    />
  );
}
