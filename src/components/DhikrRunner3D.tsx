import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Check,
  ChevronDown,
  ChevronUp,
  CircleDot,
  Flame,
  Pause,
  Play,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  DHIKR_LIST,
  DhikrCounts,
  DhikrKey,
  StreakStats,
  UserPreferences,
} from '../types/dhikr';
import { sumCounts } from '../lib/dates';
import { createProceduralTextures } from './three/proceduralTextures';
import {
  buildBridgeWorld,
  LANE_OFFSETS,
  SEGMENT_STEP_Z,
} from './three/buildBridgeWorld';

interface DhikrRunner3DProps {
  activeKey: DhikrKey;
  onSelectKey: (key: DhikrKey) => void;
  counts: DhikrCounts;
  goals: DhikrCounts;
  stats: StreakStats;
  onJumpCount: () => void;
  onUndo: () => void;
  onSwitchToRing: () => void;
  preferences: UserPreferences;
  onTogglePref: (pref: keyof UserPreferences) => void;
  isDark: boolean;
}

// Pre-allocated scratch helpers (zero GC inside animation loop)
const _burstOrigin = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function DhikrRunner3D({
  activeKey,
  onSelectKey,
  counts,
  goals,
  stats,
  onJumpCount,
  onUndo,
  onSwitchToRing,
  preferences,
  onTogglePref,
  isDark,
}: DhikrRunner3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [autoRun, setAutoRun] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [jumpPulse, setJumpPulse] = useState(false);

  // Refs synced to latest props so Three.js loop never tears down
  const isDarkRef = useRef(isDark);
  const autoRunRef = useRef(autoRun);
  const onJumpCountRef = useRef(onJumpCount);
  const applyThemeFnRef = useRef<((dark: boolean) => void) | null>(null);
  const triggerJumpFnRef = useRef<(() => void) | null>(null);

  isDarkRef.current = isDark;
  autoRunRef.current = autoRun;
  onJumpCountRef.current = onJumpCount;

  const meta = useMemo(
    () => DHIKR_LIST.find((d) => d.key === activeKey) || DHIKR_LIST[0],
    [activeKey]
  );

  const count = counts[activeKey];
  const goal = Math.max(1, goals[activeKey]);
  const pct = Math.min(100, Math.round((count / goal) * 100));
  const totalToday = sumCounts(counts);
  const totalGoal = sumCounts(goals);
  const isGoalMet = count >= goal;

  const handleJump = useCallback(() => {
    triggerJumpFnRef.current?.();
    setJumpPulse(true);
    window.setTimeout(() => setJumpPulse(false), 180);
  }, []);

  // Sync theme updates into live 3D world without rebuilding WebGL
  useEffect(() => {
    applyThemeFnRef.current?.(isDark);
  }, [isDark]);

  // Keyboard shortcuts: Space / ArrowUp to leap, H to hide/show dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      if (e.code === 'KeyH') {
        setDockCollapsed((prev) => !prev);
        return;
      }
      if (e.code === 'Space' || e.code === 'ArrowUp') {
        if (tag === 'button' || tag === 'a') return;
        e.preventDefault();
        handleJump();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleJump]);

  // Mount Three.js endless bridge world ONCE
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || 560;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(68, width / height, 0.1, 260);
    camera.position.set(0, 2.55, 0.6);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // Studio environment reflections (RoomEnvironment)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const textures = createProceduralTextures(maxAnisotropy);
    const world = buildBridgeWorld(scene, textures, isDarkRef.current);

    // Attach first-person arms & shoes directly to camera
    scene.add(camera);
    camera.add(world.fpRig.root);

    applyThemeFnRef.current = world.applyTheme;

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Runner kinematics state (mutable, zero React churn)
    let activeSegIndex = 0;
    let totalSegmentsSpawned = world.bridgeSegments.length;
    let isJumping = false;
    let jumpT = 0;
    const jumpDuration = 0.56;
    let startX = 0;
    let startY = 0;
    let startZ = 0;
    let targetX = 0;
    let targetY = 0;
    let targetZ = 0;
    let playerX = 0;
    let playerY = 0;
    let playerZ = 0;
    let landingDip = 0;
    let currentRoll = 0;
    let currentFov = 68;
    let autoRunTimer = 0;
    let elapsed = 0;
    let queuedJumps = 0;

    const findSegmentByIndex = (idx: number) =>
      world.bridgeSegments.find((s) => s.index === idx);

    const recyclePassedSegments = () => {
      for (const seg of world.bridgeSegments) {
        if (seg.zCenter > playerZ + SEGMENT_STEP_Z * 2.1) {
          const newIdx = totalSegmentsSpawned;
          totalSegmentsSpawned += 1;
          const laneIdx = (newIdx * 2 + (newIdx % 3)) % 3;
          const nextLaneX = LANE_OFFSETS[laneIdx] * 0.72;
          const nextTopY = Math.sin(newIdx * 0.75) * 0.28;
          seg.index = newIdx;
          seg.laneX = nextLaneX;
          seg.topY = nextTopY;
          seg.zCenter = -newIdx * SEGMENT_STEP_Z;
          seg.group.position.set(nextLaneX, nextTopY, seg.zCenter);
          seg.orb.visible = true;
          seg.collected = false;
        }
      }

      // Recycle flanking islands endlessly ahead
      for (const isl of world.islands) {
        if (isl.zPos > playerZ + 14) {
          isl.zPos -= 14 * 9.5;
          isl.group.position.z = isl.zPos;
        }
      }

      // Recycle floating pink lotus flowers endlessly ahead
      for (const lotus of world.lotuses) {
        if (lotus.zPos > playerZ + 12) {
          lotus.zPos -= 20 * 4.8;
          lotus.group.position.z = lotus.zPos;
        }
      }
    };

    const startNextJump = () => {
      const nextSeg = findSegmentByIndex(activeSegIndex + 1);
      if (!nextSeg) return;

      activeSegIndex += 1;
      isJumping = true;
      jumpT = 0;
      startX = playerX;
      startY = playerY;
      startZ = playerZ;
      targetX = nextSeg.laneX;
      targetY = nextSeg.topY;
      targetZ = nextSeg.zCenter;

      // Immediately credit dhikr count & burst golden orb sparkles cleanly
      onJumpCountRef.current();
      if (!nextSeg.collected) {
        nextSeg.collected = true;
        nextSeg.orb.visible = false;
      }
      _burstOrigin.set(nextSeg.laneX, nextSeg.topY + 0.35, nextSeg.zCenter);
      world.triggerSparkleBurst(_burstOrigin);
    };

    triggerJumpFnRef.current = () => {
      if (isJumping && jumpT < 0.78) {
        // Queue a single tap for ultra-responsive feel
        queuedJumps = Math.min(2, queuedJumps + 1);
        return;
      }
      startNextJump();
    };

    // Continuous game loop (rAF on GPU, afterDraw on software WebGL)
    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta() || 0.016);
      elapsed += dt;

      // Gentle auto-run cadence (Subway Surfers continuous flow)
      if (autoRunRef.current && !isJumping) {
        autoRunTimer += dt;
        if (autoRunTimer >= 0.62) {
          autoRunTimer = 0;
          startNextJump();
        }
      } else if (!autoRunRef.current) {
        autoRunTimer = 0;
      }

      // Parabolic jump interpolation between bridge segments
      let airArc = 0;
      let laneDelta = 0;
      if (isJumping) {
        jumpT += dt / jumpDuration;
        const p = Math.min(1, jumpT);
        // Smooth ease-in-out horizontal, crisp parabolic vertical arc
        const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        playerX = THREE.MathUtils.lerp(startX, targetX, eased);
        playerZ = THREE.MathUtils.lerp(startZ, targetZ, p);
        const baseY = THREE.MathUtils.lerp(startY, targetY, p);
        airArc = Math.sin(p * Math.PI) * 1.48;
        playerY = baseY + airArc;
        laneDelta = targetX - startX;

        if (p >= 1) {
          isJumping = false;
          playerX = targetX;
          playerY = targetY;
          playerZ = targetZ;
          landingDip = 0.24;
          recyclePassedSegments();
          if (queuedJumps > 0) {
            queuedJumps -= 1;
            startNextJump();
          }
        }
      } else {
        // Gentle idle bob while standing on wooden rope bridge
        airArc = 0;
      }

      // Exponentially damp landing impact & camera bank/FOV juice
      landingDip = THREE.MathUtils.damp(landingDip, 0, 9.5, dt);
      const targetRoll = isJumping ? THREE.MathUtils.clamp(-laneDelta * 0.055, -0.09, 0.09) : 0;
      currentRoll = THREE.MathUtils.damp(currentRoll, targetRoll, 7, dt);
      const targetFov = isJumping ? 73.5 : 68;
      currentFov = THREE.MathUtils.damp(currentFov, targetFov, 7, dt);
      if (Math.abs(camera.fov - currentFov) > 0.05) {
        camera.fov = currentFov;
        camera.updateProjectionMatrix();
      }

      const idleBreath = Math.sin(elapsed * 2.2) * 0.035;
      const runBob = isJumping ? 0 : Math.sin(elapsed * 6.5) * 0.04;
      camera.position.set(
        playerX,
        playerY + 2.48 + idleBreath + runBob - landingDip,
        playerZ + 0.58
      );
      camera.rotation.set(-0.22 - (isJumping ? Math.sin(jumpT * Math.PI) * 0.05 : 0), 0, currentRoll);

      // Keep river, horizon sun, and sky moving gracefully with the runner
      world.waterMesh.position.z = playerZ - 85;
      textures.waterMap.offset.y -= dt * 0.14;
      textures.waterMap.offset.x += dt * 0.025;
      textures.waterfallMap.offset.y += dt * 0.55;
      world.sunSprite.position.z = playerZ - 135;

      // Animate first-person arms & sneakers (energetic stride / mid-air jump kick!)
      const stride = Math.sin(elapsed * (isJumping ? 9 : 4.2));
      const jumpLift = isJumping ? Math.sin(Math.min(1, jumpT) * Math.PI) : 0;

      world.fpRig.leftArm.position.y = -0.35 + jumpLift * 0.12 + stride * 0.035;
      world.fpRig.rightArm.position.y = -0.35 + jumpLift * 0.12 - stride * 0.035;
      world.fpRig.leftArm.rotation.x = jumpLift * 0.35 + stride * 0.08;
      world.fpRig.rightArm.rotation.x = jumpLift * 0.35 - stride * 0.08;

      // Sneakers swing into view during leap just like the screenshot!
      world.fpRig.leftLeg.position.y = -0.58 + jumpLift * 0.25 + Math.max(0, -stride) * 0.05;
      world.fpRig.rightLeg.position.y = -0.58 + jumpLift * 0.32 + Math.max(0, stride) * 0.08;
      world.fpRig.leftLeg.rotation.x = jumpLift * 0.42 - stride * 0.12;
      world.fpRig.rightLeg.rotation.x = jumpLift * 0.55 + stride * 0.14;

      // Rotate glowing orbs & sway prayer ribbons
      for (const seg of world.bridgeSegments) {
        if (seg.orb.visible) {
          seg.orb.rotation.y = elapsed * 1.9 + seg.index * 0.5;
          seg.orb.position.y = 0.72 + Math.sin(elapsed * 2.8 + seg.index) * 0.12;
        }
        seg.ribbons.forEach((ribbon, rIdx) => {
          ribbon.rotation.x = Math.sin(elapsed * 3.8 + seg.index + rIdx) * 0.28;
        });
      }

      // Gently bob floating lotus flowers
      for (const lotus of world.lotuses) {
        lotus.group.position.y = lotus.baseY + Math.sin(elapsed * 1.4 + lotus.phase) * 0.045;
        lotus.group.rotation.y += dt * 0.04;
      }

      // Drift sakura petals gently around player
      const pAttr = world.petals.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pAttr.count; i += 1) {
        let px = pAttr.getX(i) + Math.sin(elapsed * 0.8 + i) * dt * 0.45;
        let py = pAttr.getY(i) - dt * 0.65;
        let pz = pAttr.getZ(i);
        if (py < -3.2) py = 8.5;
        if (pz > playerZ + 4) pz -= 68;
        if (pz < playerZ - 64) pz += 68;
        if (px > 14) px = -14;
        if (px < -14) px = 14;
        pAttr.setXYZ(i, px, py, pz);
      }
      pAttr.needsUpdate = true;

      // Update golden sparkle burst particles
      const sAttr = world.sparklePoints.geometry.attributes.position as THREE.BufferAttribute;
      let anyActive = false;
      for (let i = 0; i < sAttr.count; i += 1) {
        if (world.sparkleAges[i] < 0.75) {
          anyActive = true;
          world.sparkleAges[i] += dt;
          const vx = world.sparkleVelocities[i * 3];
          const vy = world.sparkleVelocities[i * 3 + 1] - 4.8 * dt;
          const vz = world.sparkleVelocities[i * 3 + 2];
          world.sparkleVelocities[i * 3 + 1] = vy;
          sAttr.setXYZ(
            i,
            sAttr.getX(i) + vx * dt,
            sAttr.getY(i) + vy * dt,
            sAttr.getZ(i) + vz * dt
          );
        } else {
          sAttr.setY(i, -100);
        }
      }
      if (anyActive) sAttr.needsUpdate = true;

      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || 560;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      applyThemeFnRef.current = null;
      triggerJumpFnRef.current = null;
      world.dispose();
      textures.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      className={`relative w-full h-[calc(100svh-7.5rem)] lg:h-[calc(100svh-4rem)] min-h-[540px] max-h-[920px] overflow-hidden select-none ${
        isDark ? 'bg-[#1a243b]' : 'bg-[#c68fb0]'
      }`}
    >
      {/* Isolated WebGL canvas mount container */}
      <div
        ref={mountRef}
        onClick={handleJump}
        role="button"
        tabIndex={0}
        aria-label={`Jump forward and count ${meta.label}. Current count ${count} of ${goal}. Tap or press Space.`}
        onKeyDown={(e) => {
          if (e.code === 'Enter') {
            e.preventDefault();
            handleJump();
          }
        }}
        className="w-full h-full cursor-pointer focus-visible:outline-none"
      />

      {/* Minimal Top-Left Unboxed Streak & Today Readout (No backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute top-4 left-4 sm:top-6 sm:left-6 z-10 flex items-center gap-2 text-xs sm:text-sm font-medium text-white dhikr-sky-text tabular-nums">
        <Flame className="w-4 h-4 text-[#ffe07a]" aria-hidden="true" />
        <span>
          {stats.currentStreak} {stats.currentStreak === 1 ? 'day' : 'days'} streak
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Today {totalToday}/{totalGoal}
        </span>
      </div>

      {/* Sky-Floating Sacred Dhikr Overlay (Directly modeled on user's reference!) */}
      <div className="pointer-events-none absolute inset-x-0 top-[10%] sm:top-[11%] z-10 flex flex-col items-center text-center px-4">
        {/* Diamond-flanked Arabic calligraphy */}
        <div className="flex items-center justify-center gap-3 sm:gap-5 mb-1">
          <span className="hidden sm:inline-block w-10 h-px bg-gradient-to-r from-transparent to-[#ffe8a3]/90" />
          <span className="text-[#ffe8a3] text-xs leading-none" aria-hidden="true">
            ◇
          </span>
          <h1
            dir="rtl"
            lang="ar"
            className={`font-arabic text-5xl sm:text-6xl md:text-7xl font-bold leading-tight dhikr-arabic-gold transition-transform duration-150 ${
              jumpPulse ? 'scale-105' : 'scale-100'
            }`}
          >
            {meta.arabic}
          </h1>
          <span className="text-[#ffe8a3] text-xs leading-none" aria-hidden="true">
            ◇
          </span>
          <span className="hidden sm:inline-block w-10 h-px bg-gradient-to-l from-transparent to-[#ffe8a3]/90" />
        </div>

        {/* Transliteration */}
        <p className="font-display text-2xl sm:text-3xl font-semibold text-white dhikr-sky-text tracking-tight">
          {meta.label}
        </p>

        {/* Quiet English meaning */}
        <p className="text-xs sm:text-sm text-[#fff6f8] dhikr-sky-text mt-0.5 mb-2.5">
          {meta.meaning}
        </p>

        {/* Prominent gold counter + thin glowing progress bar */}
        <div className="flex items-baseline justify-center gap-1 tabular-nums mb-1.5">
          <span
            className={`font-display text-4xl sm:text-5xl font-semibold text-[#ffe066] dhikr-count-gold transition-transform duration-150 ${
              jumpPulse ? 'scale-110' : 'scale-100'
            }`}
          >
            {count}
          </span>
          <span className="text-base sm:text-lg font-medium text-white/95 dhikr-sky-text">
            /{goal}
          </span>
        </div>

        <div className="w-40 sm:w-52 h-1.5 rounded-full bg-white/30 overflow-hidden shadow-sm">
          <div
            className="h-full rounded-full bg-[#ffe066] transition-all duration-200 ease-out"
            style={{ width: `${pct}%` }}
          />
        </div>

        {isGoalMet && (
          <p className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#fff8dc] dhikr-sky-text">
            <Check className="w-3.5 h-3.5 text-[#ffe066]" />
            Daily goal reached
          </p>
        )}
      </div>

      {/* Subtle tap hint floating above dock when idle */}
      {!autoRun && !dockCollapsed && (
        <div className="pointer-events-none absolute bottom-[88px] sm:bottom-[82px] left-1/2 -translate-x-1/2 z-10 text-[11px] sm:text-xs font-medium text-white/95 dhikr-sky-text whitespace-nowrap">
          Tap bridge or press Space to jump &amp; count
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock (Solid translucent rgba, NO backdrop-filter over WebGL!) */}
      <div
        className={`fixed lg:absolute bottom-[68px] lg:bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center transition-transform duration-200 ease-out max-w-[96vw] ${
          dockCollapsed ? 'translate-y-[calc(100%-30px)]' : 'translate-y-0'
        }`}
      >
        <button
          type="button"
          onClick={() => setDockCollapsed((prev) => !prev)}
          className="px-3 py-1 rounded-t-xl text-[11px] font-medium text-white flex items-center gap-1 cursor-pointer whitespace-nowrap"
          style={{ backgroundColor: 'rgba(20, 24, 34, 0.72)' }}
          aria-expanded={!dockCollapsed}
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Hide</span>
            </>
          )}
        </button>

        <div
          className="rounded-2xl border border-white/20 px-2 py-2 flex items-center gap-1.5 flex-wrap sm:flex-nowrap justify-center shadow-lg"
          style={{ backgroundColor: 'rgba(20, 24, 34, 0.76)' }}
        >
          {/* 4 Sacred Dhikr Phrase Buttons */}
          <div className="flex items-center gap-1">
            {DHIKR_LIST.map((item) => {
              const active = item.key === activeKey;
              const done = counts[item.key] >= goals[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onSelectKey(item.key)}
                  className={`min-h-[38px] px-2.5 sm:px-3 rounded-xl text-[11px] sm:text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer flex items-center gap-1 ${
                    active
                      ? 'bg-[#ffe066] text-[#1a1f24]'
                      : 'text-white/90 hover:bg-white/15'
                  }`}
                >
                  <span>{item.shortLabel}</span>
                  {done && (
                    <Check
                      className={`w-3 h-3 shrink-0 ${active ? 'text-[#14533d]' : 'text-[#ffe066]'}`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <span className="hidden sm:block w-px h-6 bg-white/20 mx-0.5" aria-hidden="true" />

          {/* Runner Controls */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setAutoRun((prev) => !prev)}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                autoRun
                  ? 'bg-[#3fa982] text-[#0d1512]'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
              title="Toggle continuous auto-run"
            >
              {autoRun ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{autoRun ? 'Pause' : 'Auto-Run'}</span>
            </button>

            <button
              type="button"
              onClick={onUndo}
              disabled={count === 0}
              aria-label="Subtract 1"
              className="min-h-[38px] min-w-[38px] rounded-xl text-white/90 hover:bg-white/15 disabled:opacity-35 flex items-center justify-center cursor-pointer"
              title="Undo last count"
            >
              <Undo2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onTogglePref('soundEnabled')}
              aria-label={preferences.soundEnabled ? 'Mute sound' : 'Unmute sound'}
              className="min-h-[38px] min-w-[38px] rounded-xl text-white/90 hover:bg-white/15 flex items-center justify-center cursor-pointer"
              title={preferences.soundEnabled ? 'Mute sound' : 'Enable sound'}
            >
              {preferences.soundEnabled ? (
                <Volume2 className="w-4 h-4 text-[#ffe066]" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={onSwitchToRing}
              className="min-h-[38px] px-2.5 rounded-xl text-xs font-medium text-white/90 hover:bg-white/15 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              title="Switch to classic Tasbih bead ring"
            >
              <CircleDot className="w-3.5 h-3.5" />
              <span>Bead Ring</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
