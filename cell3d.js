// Célula 3D para o slide "Fase Célula" (v3)
(function () {
  'use strict';

  window.CELL3D_VERSION = 'v3';

  // Painel de diagnóstico: abra o site com ?debug no final do endereço
  var debugOn = /[?&]debug\b/.test(window.location.search);
  var dbg = null;
  function say(msg) {
    if (!debugOn || !document.body) return;
    if (!dbg) {
      dbg = document.createElement('div');
      dbg.style.cssText =
        'position:fixed;left:8px;right:8px;bottom:84px;z-index:2000;' +
        'background:rgba(0,0,0,.8);color:#9ef;font:12px monospace;' +
        'padding:6px 8px;border-radius:8px;pointer-events:none;white-space:pre-wrap;';
      document.body.appendChild(dbg);
    }
    dbg.textContent = msg;
  }
  if (debugOn) {
    window.addEventListener('error', function (e) {
      say('ERRO JS: ' + e.message + ' (' + (e.filename || '').split('/').pop() + ':' + e.lineno + ')');
    });
  }

  function start() {
    try {
      if (typeof THREE === 'undefined') {
        say('cell3d v3: THREE nao carregou');
        return;
      }

      // 1. Slide: o que contém o SVG .cell-svg
      var svgEl = document.querySelector('.slide .cell-svg');
      var slide = svgEl ? svgEl.closest('.slide') : null;
      if (!slide) {
        var candidates = document.querySelectorAll('.slide[data-phase="intro"], .slide[data-phase="celula"]');
        slide = candidates.length ? candidates[candidates.length - 1] : null;
        if (slide) svgEl = slide.querySelector('svg');
      }
      if (!slide) {
        say('cell3d v3: slide da célula/intro nao encontrado');
        return;
      }

      // 2. Container com tamanho FIXO (evita encolher dentro do layout flex)
      var container = document.createElement('div');
      container.id = 'cell3d';
      container.style.cssText =
        'width:min(300px,78vw);height:min(300px,78vw);flex:0 0 auto;margin:0 auto;' +
        'touch-action:none;user-select:none;-webkit-user-select:none;' +
        '-webkit-tap-highlight-color:transparent;position:relative;';
      if (svgEl && svgEl.parentNode) {
        svgEl.parentNode.insertBefore(container, svgEl);
      } else {
        slide.appendChild(container);
      }

      // 3. Renderer
      var renderer;
      try {
        var isMobile = /Mobi|Android/i.test(navigator.userAgent) || navigator.deviceMemory && navigator.deviceMemory <= 8 || navigator.maxTouchPoints && navigator.maxTouchPoints >= 4;
        renderer = new THREE.WebGLRenderer({ alpha: true, antialias: !isMobile });
      } catch (err) {
        say('cell3d v3: WebGL indisponivel (' + err.message + ')');
        container.remove();
        return;
      }
      renderer.setPixelRatio(isMobile ? Math.min(window.devicePixelRatio || 1, 1.5) : Math.min(window.devicePixelRatio || 1, 2));
      renderer.domElement.style.cssText =
        'display:block;width:100%;height:100%;border-radius:50%;cursor:grab;';
      container.appendChild(renderer.domElement);

      function size() {
        return container.clientWidth > 10 ? container.clientWidth : 260;
      }
      function applySize() {
        var s = size();
        renderer.setSize(s, s, false);
      }
      applySize();

      // 4. Cena
      var scene = new THREE.Scene();
      var camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
      camera.position.z = 4.6;
      var group = new THREE.Group();
      scene.add(group);

      var membrane = new THREE.Mesh(
        new THREE.SphereGeometry(1, 48, 48),
        new THREE.MeshStandardMaterial({
          color: 0x66e0cc, emissive: 0x0a3b36, emissiveIntensity: 0.6,
          transparent: true, opacity: 0.45, roughness: 0.3, depthWrite: false
        })
      );
      group.add(membrane);

      var nucleus = new THREE.Mesh(
        new THREE.SphereGeometry(0.38, 32, 32),
        new THREE.MeshStandardMaterial({
          color: 0x4d6a8a, emissive: 0x16304a, emissiveIntensity: 0.5, roughness: 0.5
        })
      );
      group.add(nucleus);

      var halo = new THREE.Mesh(
        new THREE.SphereGeometry(1.12, 48, 48),
        new THREE.MeshBasicMaterial({
          color: 0x88ffe6, transparent: true, opacity: 0.12,
          side: THREE.BackSide, depthWrite: false
        })
      );
      group.add(halo);

      var colors = [0xff6b6b, 0x4ecdc4, 0xffe66d, 0x95e1d3, 0xf38181, 0xaa96da, 0xffb86b];
      var organelles = [];
      for (var i = 0; i < 7; i++) {
        var mesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.08 + Math.random() * 0.06, 16, 16),
          new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.4 })
        );
        var r = 0.5 + Math.random() * 0.25;
        var theta = Math.random() * Math.PI * 2;
        var phi = Math.acos(2 * Math.random() - 1);
        var base = new THREE.Vector3(
          r * Math.sin(phi) * Math.cos(theta),
          r * Math.sin(phi) * Math.sin(theta),
          r * Math.cos(phi)
        );
        mesh.position.copy(base);
        group.add(mesh);
        organelles.push({
          mesh: mesh,
          base: base,
          axis: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
          speed: 0.25 + Math.random() * 0.45,
          phase: Math.random() * Math.PI * 2
        });
      }

      scene.add(new THREE.AmbientLight(0xffffff, 0.5));
      var sun = new THREE.DirectionalLight(0xffffff, 1.1);
      sun.position.set(2, 3, 4);
      scene.add(sun);

      // 5. Estado
      var rafId = null, running = false, lastTime = 0, elapsed = 0;
      var dragging = false, lastX = 0, lastY = 0;
      var svgHidden = false, frames = 0;
      var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      function renderFrame(dt) {
        elapsed += dt;
        var pulse = 1 + Math.sin(elapsed * (Math.PI * 2 / 4)) * 0.03;
        membrane.scale.set(pulse, pulse, pulse);
        if (!dragging && !reducedMotion) {
          group.rotation.y += 0.15 * dt;
          group.rotation.x *= 0.96;
        }
        if (reducedMotion) {
          group.rotation.y = 0;
          group.rotation.x = 0;
        }
        for (var k = 0; k < organelles.length; k++) {
          var o = organelles[k];
          o.mesh.position.copy(o.base).applyAxisAngle(o.axis, o.phase + elapsed * o.speed * (reducedMotion ? 0.25 : 1));
        }
        renderer.render(scene, camera);
        frames++;
        if (!svgHidden && svgEl) {
          svgEl.style.display = 'none';
          svgHidden = true;
        }
        if (frames % 30 === 1) {
          var c = renderer.domElement;
          say('cell3d v3 | quadros: ' + frames + ' | canvas ' + c.width + 'x' + c.height +
              ' | caixa ' + container.clientWidth + 'x' + container.clientHeight +
              ' | ativo: ' + slide.classList.contains('active'));
        }
      }

      function loop(now) {
        if (!running) return;
        var dt = Math.min((now - lastTime) / 1000, 0.1);
        lastTime = now;
        try {
          renderFrame(dt);
        } catch (err) {
          say('ERRO no desenho: ' + err.message);
          running = false;
          return;
        }
        rafId = requestAnimationFrame(loop);
      }
      function startLoop() {
        if (running) return;
        running = true;
        applySize();
        lastTime = performance.now();
        rafId = requestAnimationFrame(loop);
      }
      function stopLoop() {
        running = false;
        if (rafId !== null) cancelAnimationFrame(rafId);
        rafId = null;
      }
      function syncActive() {
        if (slide.classList.contains('active') && !document.hidden) startLoop();
        else stopLoop();
      }

      new MutationObserver(syncActive).observe(slide, { attributes: true, attributeFilter: ['class'] });
      document.addEventListener('visibilitychange', syncActive);
      window.addEventListener('resize', applySize);

      // Arrastar a célula não troca de slide
      ['touchstart', 'touchmove', 'touchend'].forEach(function (ev) {
        container.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: true });
      });
      container.addEventListener('pointerdown', function (e) {
        dragging = true; lastX = e.clientX; lastY = e.clientY;
        try { container.setPointerCapture(e.pointerId); } catch (err) {}
        e.stopPropagation();
      });
      container.addEventListener('pointermove', function (e) {
        if (!dragging) return;
        var dx = e.clientX - lastX, dy = e.clientY - lastY;
        lastX = e.clientX; lastY = e.clientY;
        group.rotation.y += dx * 0.01;
        group.rotation.x = Math.max(-0.6, Math.min(0.6, group.rotation.x + dy * 0.01));
        e.preventDefault();
        e.stopPropagation();
      });
      function endDrag(e) {
        dragging = false;
        try { container.releasePointerCapture(e.pointerId); } catch (err) {}
      }
      container.addEventListener('pointerup', endDrag);
      container.addEventListener('pointercancel', endDrag);

      renderFrame(0);   // primeiro quadro; o SVG só some depois dele
      syncActive();
    } catch (error) {
      console.error('Erro ao inicializar a célula 3D:', error);
      say('ERRO ao iniciar: ' + error.message);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
