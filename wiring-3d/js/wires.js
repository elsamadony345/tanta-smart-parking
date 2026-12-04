/**
 * Curved 3D Jumper Wire Engine (TubeGeometry + DuPont Boots + Cable-Route Waypoints + Endpoint Beacons)
 */
(function (global) {
  'use strict';

  function resolveEndpoint(desc, bbs, pinRegistry) {
    if (desc.type === 'hole') {
      return bbs[desc.bb].getHoleWorld(desc.row, desc.col).clone();
    }
    if (desc.type === 'rail') {
      return bbs[desc.bb].getRailWorld(desc.side, desc.col).clone();
    }
    if (desc.type === 'pin') {
      const mod = pinRegistry[desc.mod];
      if (!mod || !mod[desc.pin]) {
        throw new Error(`Missing 3D pin coordinate: ${desc.mod}.${desc.pin}`);
      }
      return mod[desc.pin].clone();
    }
    throw new Error(`Unknown endpoint descriptor type: ${desc.type}`);
  }

  function isBreadboardEndpoint(desc) {
    return desc.type === 'hole' || desc.type === 'rail';
  }

  // Floor-clamped curve wrapper: guarantees Catmull-Rom splines never dip below the table surface
  class FloorClampedCurve extends THREE.Curve {
    constructor(innerCurve, minY) {
      super();
      this.innerCurve = innerCurve;
      this.minY = minY;
    }
    getPoint(t, optionalTarget) {
      const pt = this.innerCurve.getPoint(t, optionalTarget || new THREE.Vector3());
      if (pt.y < this.minY) pt.y = this.minY;
      return pt;
    }
  }

  // Compute breadboard outer X/Z clearance point just outside the nearest edge facing refPt
  function getBreadboardEdgeClearance(desc, pinPt, refPt, bbs) {
    const bb = bbs[desc.bb];
    if (!bb) return null;
    // Breadboards are rotated -PI/2: local X runs along world Z, local Z runs along world X
    const halfX = (Math.abs(bb.rotY + Math.PI / 2) < 0.01 ? global.BREADBOARD.BB_WID : global.BREADBOARD.BB_LEN) / 2;
    const halfZ = (Math.abs(bb.rotY + Math.PI / 2) < 0.01 ? global.BREADBOARD.BB_LEN : global.BREADBOARD.BB_WID) / 2;
    const minX = bb.originX - halfX;
    const maxX = bb.originX + halfX;
    const minZ = bb.originZ - halfZ;
    const maxZ = bb.originZ + halfZ;
    const margin = 3.2;

    // Determine which side refPt approaches from
    let ex = pinPt.x;
    let ez = pinPt.z;
    if (refPt.x > maxX) {
      ex = maxX + margin;
      ez = Math.max(minZ - margin, Math.min(maxZ + margin, pinPt.z));
    } else if (refPt.x < minX) {
      ex = minX - margin;
      ez = Math.max(minZ - margin, Math.min(maxZ + margin, pinPt.z));
    } else if (refPt.z < minZ) {
      ez = minZ - margin;
      ex = Math.max(minX - margin, Math.min(maxX + margin, pinPt.x));
    } else if (refPt.z > maxZ) {
      ez = maxZ + margin;
      ex = Math.max(minX - margin, Math.min(maxX + margin, pinPt.x));
    } else {
      return null;
    }

    const lowY = Math.max(1.5, Math.min(refPt.y, bb.topY - 2.0));
    const highY = bb.topY + 4.4;
    return {
      low: new THREE.Vector3(ex, lowY, ez),
      high: new THREE.Vector3(ex, highY, ez)
    };
  }

  // Chamfer sharp polyline corners so Catmull-Rom bends cleanly without cubic overshoot
  function chamferPolyline(rawPts) {
    if (rawPts.length <= 2) return rawPts;
    const out = [rawPts[0]];
    for (let i = 1; i < rawPts.length - 1; i++) {
      const prev = rawPts[i - 1];
      const curr = rawPts[i];
      const next = rawPts[i + 1];
      const dPrev = curr.distanceTo(prev);
      const dNext = curr.distanceTo(next);
      const rPrev = Math.min(3.5, dPrev * 0.28);
      const rNext = Math.min(3.5, dNext * 0.28);
      if (dPrev > 1.2) {
        out.push(new THREE.Vector3().lerpVectors(curr, prev, rPrev / dPrev));
      }
      out.push(curr);
      if (dNext > 1.2) {
        out.push(new THREE.Vector3().lerpVectors(curr, next, rNext / dNext));
      }
    }
    out.push(rawPts[rawPts.length - 1]);
    return out;
  }

  function buildCurvePoints(pA, pB, descA, descB, archHeight, waypoints, bbs) {
    if (waypoints && waypoints.length > 0) {
      const raw = [pA];
      const firstWp = new THREE.Vector3(waypoints[0][0], Math.max(1.5, waypoints[0][1]), waypoints[0][2]);
      const lastWpRaw = waypoints[waypoints.length - 1];
      const lastWp = new THREE.Vector3(lastWpRaw[0], Math.max(1.5, lastWpRaw[1]), lastWpRaw[2]);

      if (isBreadboardEndpoint(descA)) {
        raw.push(new THREE.Vector3(pA.x, pA.y + 6.5, pA.z));
        if (firstWp.y < pA.y) {
          const clrA = getBreadboardEdgeClearance(descA, pA, firstWp, bbs);
          if (clrA) {
            raw.push(clrA.high, clrA.low);
          }
        }
      }
      for (let i = 0; i < waypoints.length; i++) {
        const w = waypoints[i];
        raw.push(new THREE.Vector3(w[0], Math.max(1.5, w[1]), w[2]));
      }
      if (isBreadboardEndpoint(descB)) {
        if (lastWp.y < pB.y) {
          const clrB = getBreadboardEdgeClearance(descB, pB, lastWp, bbs);
          if (clrB) {
            raw.push(clrB.low, clrB.high);
          }
        }
        raw.push(new THREE.Vector3(pB.x, pB.y + 6.5, pB.z));
      }
      raw.push(pB);
      return chamferPolyline(raw);
    }

    // Standard short breadboard arch
    const dist = pA.distanceTo(pB);
    const liftA = isBreadboardEndpoint(descA) ? 6.5 : 4.0;
    const liftB = isBreadboardEndpoint(descB) ? 6.5 : 4.0;

    const p1 = new THREE.Vector3(pA.x, pA.y + liftA, pA.z);
    const p3 = new THREE.Vector3(pB.x, pB.y + liftB, pB.z);
    const mid = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
    const baseMaxY = Math.max(pA.y, pB.y);
    const arch = Math.max(archHeight || 14, Math.min(44, 8 + dist * 0.14));

    const q1 = new THREE.Vector3().lerpVectors(p1, mid, 0.35);
    q1.y = Math.max(p1.y + 2.5, baseMaxY + arch * 0.84);
    const q2 = new THREE.Vector3().lerpVectors(mid, p3, 0.65);
    q2.y = Math.max(p3.y + 2.5, baseMaxY + arch * 0.84);
    mid.y = baseMaxY + arch;

    return [pA, p1, q1, mid, q2, p3, pB];
  }

  function buildAllWires(scene, bbs, registry) {
    const { NETLIST, WIRE_COLORS } = global.PARKING_DATA;
    const wireMap = new Map();
    const wireMeshes = [];

    const bootGeo = new THREE.BoxGeometry(1.9, 5.2, 1.9);
    const pinTipGeo = new THREE.CylinderGeometry(0.28, 0.28, 2.2, 6);
    const pinTipMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.25, metalness: 0.85 });

    // Glowing endpoint beacons for hovered / selected wire (always visible through translucent shells)
    const beaconGroup = new THREE.Group();
    beaconGroup.visible = false;
    beaconGroup.renderOrder = 999;
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, depthTest: false, transparent: true, opacity: 0.95 });
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthTest: false });
    const beaconPool = [];
    for (let i = 0; i < 8; i++) {
      const g = new THREE.Group();
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(3.2, 16, 12), beaconMat.clone());
      sphere.renderOrder = 999;
      const ring = new THREE.Mesh(new THREE.RingGeometry(4.2, 6.4, 24), ringMat.clone());
      ring.rotation.x = -Math.PI / 2;
      ring.renderOrder = 999;
      g.add(sphere, ring);
      g.visible = false;
      beaconGroup.add(g);
      beaconPool.push(g);
    }
    scene.add(beaconGroup);

    for (let idx = 0; idx < NETLIST.length; idx++) {
      const entry = NETLIST[idx];
      const colInfo = WIRE_COLORS[entry.color] || WIRE_COLORS.white;
      const group = new THREE.Group();
      group.name = `Wire_${entry.id}`;

      const wireMat = new THREE.MeshStandardMaterial({
        color: colInfo.hex,
        roughness: entry.color === 'black' ? 0.55 : 0.42,
        metalness: 0.08,
        emissive: new THREE.Color(0x000000),
        emissiveIntensity: 0,
        transparent: true,
        opacity: 1.0
      });

      const bootMat = new THREE.MeshStandardMaterial({
        color: 0x16181d,
        roughness: 0.6,
        transparent: true,
        opacity: 1.0
      });

      const endpoints = [];
      const segmentMeshes = [];
      const bbox = new THREE.Box3();

      entry.segments.forEach((seg) => {
        const [descA, descB, archH, waypoints] = seg;
        const pA = resolveEndpoint(descA, bbs, registry.pins);
        const pB = resolveEndpoint(descB, bbs, registry.pins);
        endpoints.push(pA, pB);

        const pts = buildCurvePoints(pA, pB, descA, descB, archH, waypoints, bbs);
        const radius = entry.id === 'LINK-TX-RX' ? 0.85 : 0.58;
        const rawCurve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.35);
        const curve = new FloorClampedCurve(rawCurve, radius + 0.55);
        const curveLen = rawCurve.getLength();
        const tubularSegs = Math.max(24, Math.min(84, Math.round(curveLen * 0.28)));

        const geo = new THREE.TubeGeometry(curve, tubularSegs, radius, 8, false);
        const mesh = new THREE.Mesh(geo, wireMat);
        mesh.castShadow = true;
        mesh.userData.wireId = entry.id;
        group.add(mesh);
        segmentMeshes.push(mesh);
        wireMeshes.push(mesh);

        pts.forEach((pt) => bbox.expandByPoint(pt));

        [
          { pt: pA, desc: descA },
          { pt: pB, desc: descB }
        ].forEach(({ pt, desc }) => {
          if (isBreadboardEndpoint(desc)) {
            const boot = new THREE.Mesh(bootGeo, bootMat);
            boot.position.set(pt.x, pt.y + 3.2, pt.z);
            boot.userData.wireId = entry.id;
            group.add(boot);

            const tip = new THREE.Mesh(pinTipGeo, pinTipMat);
            tip.position.set(pt.x, pt.y + 0.5, pt.z);
            group.add(tip);
          }
        });
      });

      scene.add(group);
      wireMap.set(entry.id, {
        entry,
        group,
        wireMat,
        bootMat,
        segmentMeshes,
        endpoints,
        bbox,
        baseColor: new THREE.Color(colInfo.hex)
      });
    }

    function updateBeacons(highlightIds, timeSec) {
      if (!highlightIds || highlightIds.size === 0 || highlightIds.size > 2) {
        beaconGroup.visible = false;
        return;
      }
      beaconGroup.visible = true;
      const pts = [];
      highlightIds.forEach((id) => {
        const w = wireMap.get(id);
        if (w) {
          pts.push({ pos: w.endpoints[0], color: w.baseColor });
          pts.push({ pos: w.endpoints[w.endpoints.length - 1], color: w.baseColor });
          if (w.endpoints.length > 2) {
            pts.push({ pos: w.endpoints[1], color: new THREE.Color(0x38bdf8) });
          }
        }
      });

      const pulse = 1 + 0.24 * Math.sin(timeSec * 6.0);
      for (let i = 0; i < beaconPool.length; i++) {
        const b = beaconPool[i];
        if (i < pts.length) {
          b.visible = true;
          b.position.copy(pts[i].pos);
          b.position.y += 2.6;
          b.scale.setScalar(pulse);
          const c = pts[i].color.getHex() === 0x262930 ? 0x38bdf8 : pts[i].color.getHex();
          b.children[0].material.color.setHex(c);
        } else {
          b.visible = false;
        }
      }
    }

    return { wireMap, wireMeshes, updateBeacons };
  }

  global.WIRES_3D = { buildAllWires };
})(window);
