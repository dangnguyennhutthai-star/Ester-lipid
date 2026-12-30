import test from 'node:test';
import assert from 'node:assert/strict';
import { computeBottleLayout, computeCameraFit, computeVesselZ } from './layout';

test('portrait phone layout keeps every bottle strictly inside horizontal viewport frustum', () => {
  const portraitAspects = [0.46, 0.56, 0.68]; // tall phone, standard phone, compact split screen
  const counts = [3, 4, 5, 6, 7, 12, 13];

  for (const aspect of portraitAspects) {
    for (const count of counts) {
      const slots = computeBottleLayout(count, aspect);
      assert.equal(slots.length, count);

      const cam = computeCameraFit(aspect, count);
      const tanHalfFov = Math.tan(((cam.fov / 2) * Math.PI) / 180);

      for (const s of slots) {
        const dist = cam.position[2] - s.z;
        assert.ok(dist > 4, `bottle too close to camera for aspect=${aspect}, count=${count}`);
        const visibleHalfW = dist * tanHalfFov * aspect;
        const bottleOuterEdge = Math.abs(s.x) + 0.44;
        assert.ok(
          bottleOuterEdge < visibleHalfW,
          `bottle clipped horizontally (edge=${bottleOuterEdge.toFixed(2)} >= halfW=${visibleHalfW.toFixed(2)}) for aspect=${aspect}, count=${count}`,
        );
      }

      // Vessel sits strictly behind the front bottle rows so nothing overlaps
      const vesselZ = computeVesselZ(aspect);
      const closestBottleZ = Math.min(...slots.map((s) => s.z));
      assert.ok(vesselZ < closestBottleZ - 1.5);
    }
  }
});

test('desktop layout keeps flanking symmetric arcs around vessel', () => {
  const slots5 = computeBottleLayout(5, 1.6);
  assert.equal(slots5.length, 5);
  assert.equal(computeVesselZ(1.6), 0);
  const cam = computeCameraFit(1.6, 5);
  assert.equal(cam.position[2], 9.2);
});

test('portrait camera keeps beaker mouth below top card and front bottles above bottom dock', () => {
  const aspects = [0.46, 0.56, 0.65]; // tall phone, standard phone, short in-browser phone frame (e.g. 390x600)
  for (const aspect of aspects) {
    for (const count of [5, 6, 12, 13]) {
      const cam = computeCameraFit(aspect, count);
      const vesselZ = computeVesselZ(aspect);
      const slots = computeBottleLayout(count, aspect);
      const maxBottleZ = Math.max(...slots.map((s) => s.z));

      const fy = cam.lookAt[1] - cam.position[1];
      const fz = cam.lookAt[2] - cam.position[2];
      const flen = Math.hypot(fy, fz);
      const fwdY = fy / flen;
      const fwdZ = fz / flen;
      const upY = -fwdZ;
      const upZ = fwdY;
      const tanHalfFov = Math.tan(((cam.fov / 2) * Math.PI) / 180);

      const projectScreenYFrac = (wy: number, wz: number) => {
        const dy = wy - cam.position[1];
        const dz = wz - cam.position[2];
        const depth = dy * fwdY + dz * fwdZ;
        const projY = dy * upY + dz * upZ;
        const ndcY = projY / (depth * tanHalfFov);
        return (1 - ndcY) / 2;
      };

      const beakerMouthFrac = projectScreenYFrac(2.04, vesselZ);
      const frontBaseFrac = projectScreenYFrac(0, maxBottleZ);
      assert.ok(
        beakerMouthFrac > 0.30,
        `beaker mouth too high (${(beakerMouthFrac * 100).toFixed(1)}%) for aspect=${aspect}, count=${count}`,
      );
      assert.ok(
        frontBaseFrac < 0.76,
        `front bottle base too low (${(frontBaseFrac * 100).toFixed(1)}%) for aspect=${aspect}, count=${count}`,
      );
    }
  }
});
