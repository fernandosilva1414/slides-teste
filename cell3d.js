// Célula 3D para slide Fase Célula
(function() {
  'use strict';

  try {
    if (typeof THREE === 'undefined') {
      console.warn('Three.js (global r128) não encontrado. Cell3D não será carregada.');
      return;
    }

    // Iniciar quando o DOM estiver pronto
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initCell3D);
    } else {
      initCell3D();
    }

    function initCell3D() {
      // Localizar o slide correto
      let slide = (function(){ const s = document.querySelector('.slide .cell-svg'); return s ? s.closest('.slide') : null; })() || document.querySelector('.slide[data-phase="celula"]');
      if (!slide) {
        slide = document.querySelector('.slide .cell-svg');
      }
      if (!slide || !slide.closest('.slide')) {
        return;
      }

      const slideElement = slide.closest('.slide');

      // Criar container 3D
      const container = document.createElement('div');
      container.id = 'cell3d';
      container.style.cssText = `
        width: 100%;
        max-width: 300px;
        aspect-ratio: 1/1;
        margin: 0 auto;
        touch-action: none;
        user-select: none;
      `;

      // Inserir antes do SVG original
      const svgEl = slide.querySelector('.cell-svg');
      if (svgEl) {
        slideElement.insertBefore(container, svgEl);
      } else {
        slideElement.appendChild(container);
      }

      // CSS inline para o container
      const style = document.createElement('style');
      style.textContent = `
        #cell3d {
          position: relative;
        }
        #cell3d canvas {
          border-radius: 50%;
          cursor: grab;
        }
        #cell3d canvas:active {
          cursor: grabbing;
        }
      `;
      container.appendChild(style);

      // Criar cena
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
      camera.position.z = 4.6;

      const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
      renderer.setSize(container.clientWidth, container.clientHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      container.appendChild(renderer.domElement);

      // Membrana
      const membraneGeo = new THREE.SphereGeometry(1, 48, 48);
      const membraneMat = new THREE.MeshStandardMaterial({
        color: 0x88ddcc,
        transparent: true,
        opacity: 0.45,
        roughness: 0.3,
      });
      const membrane = new THREE.Mesh(membraneGeo, membraneMat);
      scene.add(membrane);

      // Núcleo
      const nucleusGeo = new THREE.SphereGeometry(0.38, 32, 32);
      const nucleusMat = new THREE.MeshStandardMaterial({
        color: 0x556677,
        transparent: true,
        opacity: 0.7,
        roughness: 0.5,
        emissive: 0x112233,
        emissiveIntensity: 0.2,
      });
      const nucleus = new THREE.Mesh(nucleusGeo, nucleusMat);
      scene.add(nucleus);

      // Organelas orbitantes
      const organelles = [];
      const colors = [0xff6b6b, 0x4ecdc4, 0xffe66d, 0x95e1d3, 0xf38181, 0xaa96da];

      for (let i = 0; i < 7; i++) {
        const radius = 0.08 + Math.random() * 0.06;
        const geometry = new THREE.SphereGeometry(radius, 16, 16);
        const material = new THREE.MeshStandardMaterial({
          color: colors[i % colors.length],
          roughness: 0.4,
        });
        const organelle = new THREE.Mesh(geometry, material);

        // Posição inicial aleatória dentro da membrana
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI;
        const r = Math.random() * 0.7;
        organelle.position.set(
          r * Math.sin(phi) * Math.cos(theta),
          r * Math.sin(phi) * Math.sin(theta),
          r * Math.cos(phi)
        );

        // Propriedades de órbita
        organelle.userData = {
          orbitSpeed: 0.3 + Math.random() * 0.4,
          orbitAxis: new THREE.Vector3(
            Math.random() - 0.5,
            Math.random() - 0.5,
            Math.random() - 0.5
          ).normalize(),
        };

        scene.add(organelle);
        organelles.push(organelle);
      }

      // Halo
      const haloGeo = new THREE.SphereGeometry(1.12, 64, 64);
      const haloMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.1,
        side: THREE.BackSide,
      });
      const halo = new THREE.Mesh(haloGeo, haloMat);
      scene.add(halo);

      // Luzes
      const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
      scene.add(ambientLight);

      const directionalLight = new THREE.DirectionalLight(0xffffff, 1.1);
      directionalLight.position.set(2, 3, 4);
      scene.add(directionalLight);

      let isRunning = false;
      let isPaused = false;
      let lastTime = 0;
      let rotationY = 0;
      let isDragging = false;
      let previousMouseX = 0;
      let autoRotateSpeed = 0.08;

      // Loop de animação
      function animate(time) {
        requestAnimationFrame(animate);

        if (!isRunning || isPaused) return;

        const delta = (time - lastTime) / 1000;
        lastTime = time;

        // Pulsar membrana
        const pulse = 1 + Math.sin(time * 0.00157) * 0.025; // 4 seconds cycle
        membrane.scale.set(pulse, pulse, pulse);

        // Rotação suave
        if (!isDragging) {
          rotationY += autoRotateSpeed * delta;
        }

        scene.rotation.y = rotationY;

        // Organelas orbitando
        organelles.forEach(organelle => {
          const userData = organelle.userData;
          organelle.rotateOnAxis(
            userData.orbitAxis,
            userData.orbitSpeed * delta * 0.5
          );
        });

        renderer.render(scene, camera);
      }

      // Ativar quando o slide ficar visível
      const observer = new MutationObserver((mutations) => {
        mutations.forEach(mutation => {
          mutation.addedNodes.forEach(node => {
            if (node === slideElement && !isRunning) {
              isRunning = true;
              lastTime = performance.now();
              animate(lastTime);
            }
          });

          // Verificar mudança de classe active
          const wasActive = slideElement.classList.contains('active');
          const nowActive = slideElement.classList.contains('active');
          if (nowActive && wasActive !== nowActive && isRunning) {
            isPaused = false;
          } else if (!nowActive && wasActive !== nowActive && isRunning) {
            isPaused = true;
          }
        });
      });

      observer.observe(slideElement, {
        attributes: true,
        childList: true,
        subtree: true,
      });

      // Redimensionar
      window.addEventListener('resize', () => {
        if (slideElement.clientWidth > 0) {
          camera.aspect = slideElement.clientWidth / slideElement.clientHeight;
          camera.updateProjectionMatrix();
          renderer.setSize(slideElement.clientWidth, slideElement.clientHeight);
        }
      });

      // Interatividade com Pointer Events
      container.addEventListener('pointerdown', (e) => {
        isDragging = true;
        previousMouseX = e.clientX;
        container.setPointerCapture(e.pointerId);
      });

      container.addEventListener('pointermove', (e) => {
        if (!isDragging) return;

        const deltaX = e.clientX - previousMouseX;
        scene.rotation.y += deltaX * 0.01;

        e.preventDefault();
        e.stopPropagation();
      });

      container.addEventListener('pointerup', (e) => {
        isDragging = false;
        container.releasePointerCapture(e.pointerId);
      });

      container.addEventListener('pointercancel', (e) => {
        isDragging = false;
        container.releasePointerCapture(e.pointerId);
      });

      // Esconder SVG original após a primeira renderização bem-sucedida
      if (svgEl) {
        const checkRender = setInterval(() => {
          if (renderer.domElement.width > 0 && renderer.domElement.height > 0) {
            clearInterval(checkRender);
            svgEl.style.display = 'none';
          }
        }, 100);
      }
    }
  } catch (error) {
    console.error('Erro ao inicializar Cell3D:', error);
  }
})();
