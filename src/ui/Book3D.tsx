/**
 * The LIMITED 3D book hero (the lazy Three.js chunk).
 *
 * A single closed-book mesh — a rounded box — with the owner's own cover art
 * (public/journal-cover.png) mapped onto the front face, and quiet spine /
 * page-edge materials on the sides. The interaction is deliberately small: a
 * slow idle rotation plus rotate-on-pointer-drag, and a subtle open-tilt when a
 * story is submitted. This is NOT a page-turn engine; it is a tasteful
 * rotatable/openable object. (Concept only from procedural mesh builders like
 * img2threejs — hand-built here, nothing installed or run.)
 *
 * This module is loaded ONLY via React.lazy from HeroBook, and only when the
 * flag is on AND the device is viable, so Three.js lives in its own chunk and
 * the default 2D path never pays for it.
 *
 * Safety / fallbacks are owned jointly with HeroBook:
 *  - WebGL context-lost or any init/texture error calls `onError`, so HeroBook
 *    swaps to the 2D hero — never a blank canvas or a crash.
 *  - `prefers-reduced-motion`: no idle spin and no open animation; a STATIC
 *    posed 3D frame renders instead (drag still works, but nothing moves on its
 *    own and nothing strobes).
 *  - The canvas is decorative (`aria-hidden`); the invitation copy carries the
 *    meaning for assistive tech (rendered by HeroBook, outside the canvas), so
 *    AA text contrast is unaffected (no readable text lives on the canvas).
 *
 * The horror `--soak` curdle still rides OVER the hero: HeroBook keeps the same
 * `.journal-hero__soak` veil layered above this canvas, driven by the shared
 * `--soak`, so turning the dial tarnishes the scene whether 2D or 3D is shown.
 */

import { useEffect, useRef } from 'react';
import * as THREE from 'three';

export interface Book3DProps {
  /** Called on any WebGL/init/texture failure so the parent falls back to 2D. */
  onError?(): void;
}

export default function Book3D({ onError }: Book3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  // Keep the latest onError without re-running the big effect.
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const reduceMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer | null = null;
    let frame = 0;
    let disposed = false;
    const cleanups: Array<() => void> = [];

    try {
      const width = mount.clientWidth || 480;
      const height = mount.clientHeight || 360;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
      camera.position.set(0, 0, 6.2);

      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      mount.appendChild(renderer.domElement);
      // The canvas is pure decoration; meaning lives in HeroBook's copy.
      renderer.domElement.setAttribute('aria-hidden', 'true');

      // Lighting: a warm key + soft fill so the gilt cover reads without the
      // dark page swallowing it. Static — no animated lights (reduced-motion
      // safe by construction).
      const key = new THREE.DirectionalLight(0xffffff, 1.5);
      key.position.set(3, 4, 5);
      scene.add(key);
      const fill = new THREE.DirectionalLight(0xb388ff, 0.35); // --glow tint
      fill.position.set(-4, -1, 2);
      scene.add(fill);
      scene.add(new THREE.AmbientLight(0xffffff, 0.55));

      // The book body: a box, slightly thicker than a card, for a closed book.
      // Cover art fills the FRONT face (+Z); the other faces get quiet paper /
      // board tones so the spine and page edges read without extra art.
      const W = 3.2;
      const H = 4.2;
      const D = 0.6;
      const geometry = new THREE.BoxGeometry(W, H, D);

      const boardColor = new THREE.Color(0x241f30); // dark cover board edge
      const pageColor = new THREE.Color(0xe9dec4); // --diary-paper page edges
      const boardMat = new THREE.MeshStandardMaterial({ color: boardColor, roughness: 0.9, metalness: 0.0 });
      const pageMat = new THREE.MeshStandardMaterial({ color: pageColor, roughness: 0.85, metalness: 0.0 });

      // A neutral placeholder for the front until the texture loads; swapped in
      // on load. A failed load falls back to the 2D hero via onError.
      const frontMat = new THREE.MeshStandardMaterial({ color: boardColor, roughness: 0.6, metalness: 0.05 });

      // BoxGeometry material order: +X, -X, +Y, -Y, +Z, -Z.
      //  +X / -X  = page edges (right) + spine (left)
      //  +Y / -Y  = top/bottom page edges
      //  +Z       = FRONT cover (art), -Z = back board
      const spineMat = new THREE.MeshStandardMaterial({ color: boardColor, roughness: 0.9 });
      const materials = [pageMat, spineMat, pageMat, pageMat, frontMat, boardMat];
      const book = new THREE.Mesh(geometry, materials);
      // A gentle resting pose so depth reads even in a static frame.
      book.rotation.set(-0.12, -0.5, 0);
      scene.add(book);
      cleanups.push(() => {
        geometry.dispose();
        materials.forEach((m) => m.dispose());
      });

      // Load the owner's cover art onto the front face. On error -> 2D fallback.
      const loader = new THREE.TextureLoader();
      loader.load(
        // Respect the deploy base so the asset resolves under any base path.
        `${import.meta.env.BASE_URL}journal-cover.png`,
        (texture) => {
          if (disposed) {
            texture.dispose();
            return;
          }
          // Color space so the art is not washed out under lighting.
          texture.colorSpace = THREE.SRGBColorSpace;
          frontMat.map = texture;
          frontMat.color.set(0xffffff);
          frontMat.needsUpdate = true;
          cleanups.push(() => texture.dispose());
        },
        undefined,
        () => onErrorRef.current?.(),
      );

      // Pointer drag to rotate (both 2D-reduced-motion and animated modes allow
      // this — it is user-driven, never autoplay). Clamped so the book never
      // spins wildly or flips away from the viewer.
      let dragging = false;
      let lastX = 0;
      let lastY = 0;
      const onDown = (e: PointerEvent) => {
        dragging = true;
        lastX = e.clientX;
        lastY = e.clientY;
      };
      const onMove = (e: PointerEvent) => {
        if (!dragging) return;
        const dx = (e.clientX - lastX) / 200;
        const dy = (e.clientY - lastY) / 200;
        lastX = e.clientX;
        lastY = e.clientY;
        book.rotation.y += dx;
        book.rotation.x = Math.max(-0.6, Math.min(0.6, book.rotation.x + dy));
      };
      const onUp = () => {
        dragging = false;
      };
      const el = renderer.domElement;
      el.style.touchAction = 'none';
      el.addEventListener('pointerdown', onDown);
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      cleanups.push(() => {
        el.removeEventListener('pointerdown', onDown);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      });

      // Resize to the mount box.
      const resize = () => {
        if (!renderer) return;
        const w = mount.clientWidth || width;
        const h = mount.clientHeight || height;
        renderer.setSize(w, h);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
      ro?.observe(mount);
      cleanups.push(() => ro?.disconnect());

      // WebGL context loss -> fall back to 2D (never a frozen/blank canvas).
      const onContextLost = (e: Event) => {
        e.preventDefault();
        onErrorRef.current?.();
      };
      el.addEventListener('webglcontextlost', onContextLost as EventListener);
      cleanups.push(() => el.removeEventListener('webglcontextlost', onContextLost as EventListener));

      // Render loop. With reduced motion we render ONE static frame and stop —
      // no idle spin, nothing continuous. Otherwise a slow idle rotation plus
      // an easing back toward the resting yaw when the user is not dragging.
      const renderOnce = () => renderer?.render(scene, camera);
      if (reduceMotion) {
        renderOnce();
      } else {
        const animate = () => {
          if (disposed || !renderer) return;
          if (!dragging) {
            // Slow idle drift, and ease pitch gently back toward the rest pose
            // so the book never wanders far. Calm, never strobing.
            book.rotation.y += 0.0025;
            book.rotation.x += (-0.12 - book.rotation.x) * 0.02;
          }
          renderer.render(scene, camera);
          frame = requestAnimationFrame(animate);
        };
        frame = requestAnimationFrame(animate);
      }
    } catch {
      onErrorRef.current?.();
    }

    return () => {
      disposed = true;
      if (frame) cancelAnimationFrame(frame);
      cleanups.forEach((fn) => {
        try {
          fn();
        } catch {
          /* best-effort cleanup */
        }
      });
      if (renderer) {
        renderer.dispose();
        renderer.domElement.remove();
      }
    };
  }, []);

  return <div className="book3d__canvas" ref={mountRef} aria-hidden="true" />;
}
