import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { X, Sparkles } from 'lucide-react';
import type { ReagentId } from '../chemistry/data';
import { ELEMENT_STYLE, MOLECULE_MODELS } from '../chemistry/molecules';

interface MoleculeViewerDialogProps {
  reagentId: ReagentId | null;
  onClose: () => void;
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function MoleculeViewerDialog({ reagentId, onClose }: MoleculeViewerDialogProps) {
  const [highlightGroup, setHighlightGroup] = useState(true);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const highlightRef = useRef(highlightGroup);
  highlightRef.current = highlightGroup;
  const rebuildHighlightRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    rebuildHighlightRef.current?.();
  }, [highlightGroup]);

  useEffect(() => {
    if (!reagentId) return;
    const container = mountRef.current;
    if (!container) return;

    const model = MOLECULE_MODELS[reagentId];
    if (!model) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = container.clientWidth || 360;
    const height = container.clientHeight || 280;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x0b1220, 1);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.0);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xfff7ed, 2.2);
    key.position.set(6, 7, 8);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x38bdf8, 1.1);
    rim.position.set(-6, -3, -5);
    scene.add(rim);

    // Compute molecule bounding span to frame camera cleanly
    const maxCoord = model.atoms.reduce(
      (m, a) => Math.max(m, Math.abs(a.x), Math.abs(a.y), Math.abs(a.z)),
      1.6,
    );
    const camDist = Math.max(5.2, maxCoord * 2.1);

    const camera = new THREE.PerspectiveCamera(38, width / Math.max(1, height), 0.1, 80);
    camera.position.set(0, 0.8, camDist);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 2.8;
    controls.maxDistance = 18;

    const root = new THREE.Group();
    scene.add(root);

    const disposables: Array<{ dispose: () => void }> = [];
    const atomEntries: Array<{
      mesh: THREE.Mesh;
      mat: THREE.MeshStandardMaterial;
      baseColor: number;
      group?: string;
    }> = [];
    const bondEntries: Array<{
      mat: THREE.MeshStandardMaterial;
      baseColor: number;
      group?: string;
    }> = [];

    const sphereGeo = new THREE.SphereGeometry(1, 20, 16);
    const bondGeo = new THREE.CylinderGeometry(0.085, 0.085, 1, 12);
    disposables.push(sphereGeo, bondGeo);

    for (const atom of model.atoms) {
      const style = ELEMENT_STYLE[atom.element];
      const baseColor = new THREE.Color(style.color).getHex();
      const mat = new THREE.MeshStandardMaterial({
        color: baseColor,
        roughness: 0.28,
        metalness: atom.element === 'Ni' ? 0.85 : 0.18,
      });
      const mesh = new THREE.Mesh(sphereGeo, mat);
      mesh.position.set(atom.x, atom.y, atom.z);
      mesh.scale.setScalar(style.radius);
      root.add(mesh);
      atomEntries.push({ mesh, mat, baseColor, group: atom.group });
      disposables.push(mat);
    }

    const up = new THREE.Vector3(0, 1, 0);
    const dir = new THREE.Vector3();
    const perp = new THREE.Vector3();
    const aPos = new THREE.Vector3();
    const bPos = new THREE.Vector3();

    for (const bond of model.bonds) {
      const from = model.atoms[bond.from];
      const to = model.atoms[bond.to];
      if (!from || !to) continue;
      aPos.set(from.x, from.y, from.z);
      bPos.set(to.x, to.y, to.z);
      dir.subVectors(bPos, aPos);
      const len = dir.length();
      if (len < 0.05) continue;
      const mid = new THREE.Vector3().addVectors(aPos, bPos).multiplyScalar(0.5);
      const quat = new THREE.Quaternion().setFromUnitVectors(up, dir.clone().normalize());

      const baseColor = 0x94a3b8;
      const mat = new THREE.MeshStandardMaterial({
        color: baseColor,
        roughness: 0.35,
        metalness: 0.32,
      });
      disposables.push(mat);

      if (bond.order === 2) {
        perp.set(-dir.y, dir.x, 0).normalize();
        if (perp.lengthSq() < 0.01) perp.set(0, 0, 1);
        perp.multiplyScalar(0.11);
        for (const sign of [-1, 1]) {
          const cyl = new THREE.Mesh(bondGeo, mat);
          cyl.position.copy(mid).addScaledVector(perp, sign);
          cyl.quaternion.copy(quat);
          cyl.scale.set(0.75, len, 0.75);
          root.add(cyl);
        }
      } else {
        const cyl = new THREE.Mesh(bondGeo, mat);
        cyl.position.copy(mid);
        cyl.quaternion.copy(quat);
        cyl.scale.set(1, len, 1);
        root.add(cyl);
      }
      bondEntries.push({ mat, baseColor, group: bond.group });
    }

    const applyHighlight = () => {
      const enabled = highlightRef.current;
      for (const a of atomEntries) {
        if (enabled && a.group === 'double_bond') {
          a.mat.color.setHex(0x38bdf8);
          a.mat.emissive.setHex(0x0284c7);
          a.mat.emissiveIntensity = 0.7;
        } else if (enabled && (a.group === 'ester' || a.group === 'acid' || a.group === 'alcohol')) {
          a.mat.color.setHex(a.baseColor);
          a.mat.emissive.setHex(a.group === 'alcohol' ? 0x10b981 : 0xf59e0b);
          a.mat.emissiveIntensity = 0.42;
        } else {
          a.mat.color.setHex(a.baseColor);
          a.mat.emissive.setHex(0x000000);
          a.mat.emissiveIntensity = 0;
        }
      }
      for (const b of bondEntries) {
        if (enabled && b.group === 'double_bond') {
          b.mat.color.setHex(0x38bdf8);
          b.mat.emissive.setHex(0x0ea5e9);
          b.mat.emissiveIntensity = 0.85;
        } else if (enabled && (b.group === 'ester' || b.group === 'acid' || b.group === 'alcohol')) {
          b.mat.color.setHex(b.group === 'alcohol' ? 0x34d399 : 0xfbbf24);
          b.mat.emissive.setHex(b.group === 'alcohol' ? 0x059669 : 0xd97706);
          b.mat.emissiveIntensity = 0.5;
        } else {
          b.mat.color.setHex(b.baseColor);
          b.mat.emissive.setHex(0x000000);
          b.mat.emissiveIntensity = 0;
        }
      }
    };

    // On-demand render pacing with software-WebGL afterDraw safety
    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || !gl.fenceSync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        controls.update();
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    controls.addEventListener('change', requestRender);
    rebuildHighlightRef.current = () => {
      applyHighlight();
      requestRender();
    };
    applyHighlight();
    requestRender();

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 360;
      const h = container.clientHeight || 280;
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      rebuildHighlightRef.current = null;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      disposables.forEach((d) => d.dispose());
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [reagentId]);

  if (!reagentId) return null;
  const model = MOLECULE_MODELS[reagentId];
  if (!model) return null;

  const uniqueElements = Array.from(new Set(model.atoms.map((a) => a.element)));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="molecule-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
      style={{ backgroundColor: 'rgba(6, 10, 18, 0.80)' }}
      onClick={onClose}
    >
      <div
        className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 text-slate-100 shadow-2xl"
        style={{ backgroundColor: '#111a2a' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-700/70 px-4 py-3 sm:px-5 sm:py-4">
          <div className="min-w-0">
            <h2 id="molecule-modal-title" className="truncate text-base font-semibold text-white sm:text-lg">
              Cấu trúc 3D: {model.displayName}
            </h2>
            <p className="mt-0.5 font-mono text-xs text-sky-300">{model.formula}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ mô hình phân tử 3D"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="relative h-[250px] w-full shrink-0 bg-[#0b1220] sm:h-[320px]">
          <div ref={mountRef} data-testid="molecule-canvas" className="h-full w-full" />
          <p className="pointer-events-none absolute bottom-2 left-3 text-[11px] text-slate-400">
            Kéo để xoay 360° · Cuộn / chụm để phóng to
          </p>
        </div>

        <div className="space-y-3 overflow-y-auto px-4 py-3.5 sm:px-5 sm:py-4">
          <p className="text-xs leading-relaxed text-slate-300 sm:text-sm">
            {model.structureNote}
          </p>

          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-700/60 pt-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-slate-300">
              {uniqueElements.map((el) => (
                <span key={el} className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-white/25"
                    style={{ backgroundColor: ELEMENT_STYLE[el].color }}
                    aria-hidden="true"
                  />
                  {ELEMENT_STYLE[el].label}
                </span>
              ))}
            </div>

            {model.highlightLabel && (
              <button
                type="button"
                onClick={() => setHighlightGroup((v) => !v)}
                aria-pressed={highlightGroup}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  highlightGroup
                    ? 'border-sky-400 bg-sky-500/20 text-sky-200 hover:bg-sky-500/30'
                    : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {highlightGroup ? `Đang tô nổi: ${model.highlightLabel}` : `Tô nổi: ${model.highlightLabel}`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
