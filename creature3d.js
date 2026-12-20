// Criatura 3D para o slide "Fase Criatura" (v1)
(function () {
  'use strict';

  window.CREATURE3D_VERSION = 'v1';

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
        say('creature3d v1: THREE nao carregou');
        return;
      }

      // 1. Slide
      var svgEl = document.querySelector('.slide[data-phase="creatura"] svg');
      var slide = svgEl ? svgEl.closest('.slide') : null;
      if (!slide) {
        var candidates = document.querySelectorAll('.slide[data-phase="creatura"]');
        slide = candidates.length ? candidates[candidates.length - 1] : null;
        if (slide) svgEl = slide.querySelector('svg');
      }
      if (!slide) {
        say('creature3d v1: slide da creatura nao encontrado');
        return;
      }

      // 2. Container
      var container = document.createElement('div');
      container.id = 'creature3d';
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
        say('creature3d v1: WebGL indisponivel (' + err.message + ')');
        container.remove();
        return;
      }
      renderer.setPixelRatio(isMobile ? Math.min(window.devicePixelRatio || 1, 1.5) : Math.min(window.devicePixelRatio || 1, 2));
      renderer.domElement.style.cssText =
        'display:block;width:100%;height:100%;cursor:grab;';
      container.appendChild(renderer.domElement);

      function size() {
        return container.clientWidth > 10 ? container.clientWidth : 260;
      }
      function applySize() {
        var s = size();
        renderer.setSize(s, s, false);
      }
      applySize();

      // 4. Cena, Câmera e Luzes
      var scene = new THREE.Scene();
      var camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
      camera.position.set(0, 0.9, 6.5);
      camera.lookAt(0, 0.9, 0);

      var rootGroup = new THREE.Group();
      scene.add(rootGroup);

      scene.add(new THREE.AmbientLight(0xffffff, 0.55));
      var dirLight = new THREE.DirectionalLight(0xffffff, 1.1);
      dirLight.position.set(2, 4, 5);
      scene.add(dirLight);

      var pointLight = new THREE.PointLight(0xaaffaa, 0.8, 5);
      pointLight.position.set(0, 1.5, -2);
      scene.add(pointLight);

      // --- CRIAÇÃO DO BICHO HUMANOIDE ---
      var matSkin = new THREE.MeshStandardMaterial({ color: 0x556b2f, roughness: 0.6 });
      var matSkinDark = new THREE.MeshStandardMaterial({ color: 0x3b4a1e, roughness: 0.7 });
      var matShadow = new THREE.MeshBasicMaterial({ color: 0x112211, transparent: true, opacity: 0.35 });

      window.setCreatureDiet = function(diet) {
        var color, darkColor;
        switch(diet) {
          case 'carnivore': color = 0x880000; darkColor = 0x440000; break;
          case 'omnivore': color = 0x663399; darkColor = 0x331a4d; break;
          case 'herbivore': color = 0x004488; darkColor = 0x002244; break;
          default: color = 0x556b2f; darkColor = 0x3b4a1e;
        }
        matSkin.color.set(color);
        matSkinDark.color.set(darkColor);
        say('Dieta setada para: ' + diet);
      };

      // Sombra no chão
      var shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), matShadow);
      shadowMesh.rotation.x = -Math.PI / 2;
      shadowMesh.position.y = 0.01;
      rootGroup.add(shadowMesh);

      // Altura total ~2.4 unidades (centrado verticalmente em torno de y = 0.9)
      // Grupo geral do bicho (para animação de respirar/balançar)
      var creatureGroup = new THREE.Group();
      creatureGroup.position.y = 0.1; // acima do chão
      rootGroup.add(creatureGroup);

      // Tronco alto e magro, afinando para cima
      var torsoGeom = new THREE.CylinderGeometry(0.22, 0.32, 1.2, 16);
      torsoGeom.translate(0, 0.6, 0);
      var torsoMesh = new THREE.Mesh(torsoGeom, matSkin);
      creatureGroup.add(torsoMesh);

      // Costelas (4 toros finos)
      var ribGroup = new THREE.Group();
      for (var r = 0; r < 4; r++) {
        var ribMesh = new THREE.Mesh(
          new THREE.TorusGeometry(0.28 - r * 0.02, 0.02, 8, 24, Math.PI),
          matSkinDark
        );
        ribMesh.rotation.x = Math.PI / 2;
        ribMesh.rotation.z = Math.PI;
        ribMesh.position.set(0, 0.5 + r * 0.18, 0.05);
        ribGroup.add(ribMesh);
      }
      creatureGroup.add(ribGroup);

      // Crista de espinhos (cones) descendo pelas costas
      var spineGroup = new THREE.Group();
      for (var sp = 0; sp < 5; sp++) {
        var spineMesh = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 8), matSkinDark);
        spineMesh.rotation.x = -Math.PI / 4;
        spineMesh.position.set(0, 0.4 + sp * 0.22, -0.28);
        spineGroup.add(spineMesh);
      }
      creatureGroup.add(spineGroup);

      // Cabeça bulbosa (esfera esticada em Y), inclinada de lado
      var headGroup = new THREE.Group();
      headGroup.position.set(0.05, 1.35, 0.05);
      headGroup.rotation.z = 0.15;
      headGroup.rotation.y = -0.1;
      creatureGroup.add(headGroup);

      var headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.38, 24, 24), matSkin);
      headMesh.scale.set(1, 1.3, 1.1);
      headMesh.position.y = 0.25;
      headGroup.add(headMesh);

      // Olhos (TRÊS olhos de tamanhos diferentes, assimétricos, brancos com pupila preta e emissivo)
      var eyeMatWhite = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x444444, roughness: 0.2 });
      var eyeMatBlack = new THREE.MeshBasicMaterial({ color: 0x000000 });

      var eyesData = [
        { pos: [ -0.15, 0.35, 0.32 ], size: 0.09, pupil: 0.04 }, // esquerdo principal
        { pos: [  0.18, 0.42, 0.28 ], size: 0.06, pupil: 0.025 }, // direito alto
        { pos: [  0.02, 0.22, 0.36 ], size: 0.05, pupil: 0.02 }  // central baixo
      ];

      var eyeMeshes = [];
      for (var e = 0; e < eyesData.length; e++) {
        var ed = eyesData[e];
        var eyeGroup = new THREE.Group();
        eyeGroup.position.set(ed.pos[0], ed.pos[1], ed.pos[2]);

        var eyeball = new THREE.Mesh(new THREE.SphereGeometry(ed.size, 16, 16), eyeMatWhite);
        eyeball.scale.set(1, 1, 0.8);
        eyeGroup.add(eyeball);

        var pupil = new THREE.Mesh(new THREE.SphereGeometry(ed.pupil, 12, 12), eyeMatBlack);
        pupil.position.set(0, 0, ed.size * 0.7);
        eyeGroup.add(pupil);

        headGroup.add(eyeGroup);
        eyeMeshes.push(eyeGroup);
      }

      // Boca larga como arco fino (toro parcial) com 3 dentes (cones)
      var mouthGroup = new THREE.Group();
      mouthGroup.position.set(0, 0.05, 0.34);
      mouthGroup.rotation.x = 0.2;
      headGroup.add(mouthGroup);

      var mouthArch = new THREE.Mesh(
        new THREE.TorusGeometry(0.18, 0.015, 8, 24, Math.PI),
        matSkinDark
      );
      mouthArch.rotation.z = Math.PI;
      mouthGroup.add(mouthArch);

      for (var d = 0; d < 3; d++) {
        var tooth = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.06, 6), eyeMatWhite);
        tooth.position.set(-0.08 + d * 0.08, -0.01, 0.01);
        tooth.rotation.x = Math.PI;
        mouthGroup.add(tooth);
      }

      // --- BRAÇOS ASSIMÉTRICOS ---
      // Braço esquerdo (muito longo, quase toca o chão)
      var leftArmPivot = new THREE.Group();
      leftArmPivot.position.set(-0.35, 1.15, 0);
      creatureGroup.add(leftArmPivot);

      var leftUpperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.6, 12), matSkin);
      leftUpperArm.position.y = -0.3;
      leftArmPivot.add(leftUpperArm);

      var leftElbowPivot = new THREE.Group();
      leftElbowPivot.position.y = -0.6;
      leftArmPivot.add(leftElbowPivot);

      var leftLowerArm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.7, 12), matSkin);
      leftLowerArm.position.y = -0.35;
      leftElbowPivot.add(leftLowerArm);

      var leftHand = new THREE.Group();
      leftHand.position.y = -0.72;
      leftElbowPivot.add(leftHand);

      for (var f = 0; f < 3; f++) {
        var finger = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.01, 0.25, 8), matSkinDark);
        finger.position.set((f - 1) * 0.04, -0.12, 0);
        finger.rotation.z = (f - 1) * 0.2;
        leftHand.add(finger);
      }

      // Braço direito (normal)
      var rightArmPivot = new THREE.Group();
      rightArmPivot.position.set(0.35, 1.15, 0);
      creatureGroup.add(rightArmPivot);

      var rightUpperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.45, 12), matSkin);
      rightUpperArm.position.y = -0.22;
      rightArmPivot.add(rightUpperArm);

      var rightElbowPivot = new THREE.Group();
      rightElbowPivot.position.y = -0.45;
      rightArmPivot.add(rightElbowPivot);

      var rightLowerArm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.45, 12), matSkin);
      rightLowerArm.position.y = -0.22;
      rightElbowPivot.add(rightLowerArm);

      var rightHand = new THREE.Group();
      rightHand.position.y = -0.47;
      rightElbowPivot.add(rightHand);

      for (var fr = 0; fr < 3; fr++) {
        var fingerR = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.01, 0.18, 8), matSkinDark);
        fingerR.position.set((fr - 1) * 0.035, -0.09, 0);
        fingerR.rotation.z = (fr - 1) * 0.2;
        rightHand.add(fingerR);
      }

      // --- PERNAS CURTAS E TORTAS ---
      var legMat = matSkin;
      var footMat = matSkinDark;

      // Perna esquerda
      var leftLegPivot = new THREE.Group();
      leftLegPivot.position.set(-0.16, 0.15, 0);
      creatureGroup.add(leftLegPivot);

      var leftThigh = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.4, 12), legMat);
      leftThigh.position.set(-0.05, -0.2, 0.05);
      leftThigh.rotation.z = 0.2;
      leftLegPivot.add(leftThigh);

      var leftFoot = new THREE.Group();
      leftFoot.position.set(-0.1, -0.42, 0.08);
      leftLegPivot.add(leftFoot);

      var footBaseL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.28), footMat);
      footBaseL.position.set(0, 0, 0.05);
      leftFoot.add(footBaseL);

      for (var ft = 0; ft < 3; ft++) {
        var toeL = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.1, 8), footMat);
        toeL.rotation.x = Math.PI / 2;
        toeL.position.set(-0.06 + ft * 0.06, -0.02, 0.22);
        leftFoot.add(toeL);
      }

      // Perna direita
      var rightLegPivot = new THREE.Group();
      rightLegPivot.position.set(0.16, 0.15, 0);
      creatureGroup.add(rightLegPivot);

      var rightThigh = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.4, 12), legMat);
      rightThigh.position.set(0.05, -0.2, 0.03);
      rightThigh.rotation.z = -0.2;
      rightLegPivot.add(rightThigh);

      var rightFoot = new THREE.Group();
      rightFoot.position.set(0.1, -0.42, 0.06);
      rightLegPivot.add(rightFoot);

      var footBaseR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.28), footMat);
      footBaseR.position.set(0, 0, 0.05);
      rightFoot.add(footBaseR);

      for (var ftr = 0; ftr < 3; ftr++) {
        var toeR = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.1, 8), footMat);
        toeR.rotation.x = Math.PI / 2;
        toeR.position.set(-0.06 + ftr * 0.06, -0.02, 0.22);
        rightFoot.add(toeR);
      }


      // 5. Estado de Animação e Interação
      var rafId = null, running = false, lastTime = 0, elapsed = 0;
      var dragging = false, lastX = 0;
      var userRotationY = 0, targetUserRotY = 0;
      var svgHidden = false, frames = 0;
      var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      // Controle de piscar olhos
      var blinkTimer = 0;
      var nextBlinkTime = reducedMotion ? 8.0 : 2.0;
      var blinkDuration = reducedMotion ? 0.3 : 0.15;
      var isBlinking = false;
      var blinkElapsed = 0;

      function renderFrame(dt) {
        elapsed += dt;

        // Animação de Respirar
        var breathCycle = Math.sin(elapsed * (Math.PI * 2 / 3)); // ciclo de 3s
        creatureGroup.scale.y = 1 + breathCycle * 0.03;
        creatureGroup.scale.x = 1 - breathCycle * 0.01;
        creatureGroup.rotation.z = Math.sin(elapsed * (Math.PI * 2 / 3)) * 0.03;

        // Braços balançando em fases diferentes (braço longo oscila mais devagar)
        leftArmPivot.rotation.x = Math.sin(elapsed * 1.5) * 0.25;
        leftElbowPivot.rotation.x = -0.3 + Math.sin(elapsed * 1.5 - 1) * 0.2;

        rightArmPivot.rotation.x = Math.sin(elapsed * 2.2 + 1) * 0.35;
        rightElbowPivot.rotation.x = -0.4 + Math.sin(elapsed * 2.2) * 0.25;

        // Cabeça inclinando e girando de leve
        headGroup.rotation.y = -0.1 + Math.sin(elapsed * 1.1) * 0.08;
        headGroup.rotation.z = 0.15 + Math.cos(elapsed * 0.9) * 0.05;

        // Piscar olhos (a cada 3 a 6 segundos)
        blinkTimer += dt;
        if (!isBlinking && blinkTimer >= nextBlinkTime) {
          isBlinking = true;
          blinkElapsed = 0;
          nextBlinkTime = 3 + Math.random() * 3;
          blinkTimer = 0;
        }

        if (isBlinking) {
          blinkElapsed += dt;
          var pProgress = blinkElapsed / blinkDuration;
          if (pProgress >= 1) {
            isBlinking = false;
            for (var eb = 0; eb < eyeMeshes.length; eb++) {
              eyeMeshes[eb].scale.y = 1;
            }
          } else {
            var yScale = Math.abs(Math.sin(pProgress * Math.PI));
            yScale = Math.max(0.1, yScale);
            for (var eb2 = 0; eb2 < eyeMeshes.length; eb2++) {
              eyeMeshes[eb2].scale.y = yScale;
            }
          }
        }

        // Rotação automática oscilando ±0.5 rad no eixo Y, a menos que esteja arrastando ou redução de movimento
        if (!dragging && !reducedMotion) {
          var autoRot = Math.sin(elapsed * 0.4) * 0.5;
          rootGroup.rotation.y = autoRot + userRotationY;
        } else if (reducedMotion) {
          rootGroup.rotation.y = userRotationY || 0;
        } else {
          userRotationY += (targetUserRotY - userRotationY) * 0.2;
          rootGroup.rotation.y = userRotationY;
        }

        renderer.render(scene, camera);
        frames++;

        if (!svgHidden && svgEl) {
          svgEl.style.display = 'none';
          svgHidden = true;
        }

        if (frames % 30 === 1) {
          var c = renderer.domElement;
          say('creature3d v1 | quadros: ' + frames + ' | canvas ' + c.width + 'x' + c.height +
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

      // Eventos de Pointer e Touch para arrastar
      ['touchstart', 'touchmove', 'touchend'].forEach(function (ev) {
        container.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: true });
      });

      var isMoving = false;
      container.addEventListener('pointerdown', function (e) {
        dragging = true;
        isMoving = false;
        lastX = e.clientX;
        try { container.setPointerCapture(e.pointerId); } catch (err) {}
        e.stopPropagation();
      });

      container.addEventListener('pointermove', function (e) {
        if (!dragging) return;
        var dx = e.clientX - lastX;
        if (Math.abs(dx) > 3) isMoving = true;
        lastX = e.clientX;
        targetUserRotY += dx * 0.01;
        e.preventDefault();
        e.stopPropagation();
      });

      function endDrag(e) {
        if (!dragging) return;
        if (!isMoving && window.SlideSound && typeof window.SlideSound.playCreature === 'function') {
          window.SlideSound.playCreature();
        }
        dragging = false;
        targetUserRotY = 0;
        try { container.releasePointerCapture(e.pointerId); } catch (err) {}
      }

      container.addEventListener('pointerup', endDrag);
      container.addEventListener('pointercancel', endDrag);

      renderFrame(0);
      syncActive();

    } catch (error) {
      console.error('Erro ao inicializar a criatura 3D:', error);
      say('ERRO ao iniciar: ' + error.message);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
