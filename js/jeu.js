// ============================================================================
// JEU « DÉFENSE ORBITALE » : la vue 3D, les commandes et les écrans.
// Toutes les règles sont dans jeu-moteur.js.
// ============================================================================
const Jeu = (() => {
    const { Partie, TYPES, BONUS, TERRE, ORBITE, ecartAngle } = MoteurJeu;
    const $ = id => document.getElementById(id);
    const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const nb = v => Math.round(v).toLocaleString('fr-FR');
    const TEINTES = { triple: '#ffd76a', rapide: '#ff8a5c', soin: '#7ff0a8', bouclier: '#74d9ff' };
    const SYMBOLES = { triple: 'M-5 6L0 -7M0 7V-8M5 6L0 -7', rapide: 'M2 -9L-5 1H0L-2 9L5 -1H0Z', soin: 'M0 -8V8M-8 0H8', bouclier: 'M0 -9L8 -5V1C8 6 4 8 0 10C-4 8 -8 6 -8 1V-5Z' };

    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, 1, 4000);
    const soleil = { value: new THREE.Vector3(-60, 45, 55) };
    const base = new THREE.Vector3(), souris = new THREE.Vector2(), rayon = new THREE.Raycaster(), plan = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), point = new THREE.Vector3();
    let partie = null, etat = 'accueil', secousse = 0, ralenti = 0, alerte = 0, record = 0;
    let terre, station, coque, tirs, particules, ondeMesh, eclair, anneau;
    const formes = {}, corps = new Map(), pastilles = new Map(), touches = new Set();
    const entree = { angle: null, sens: 0, tir: false, onde: false };
    try { record = Number(localStorage.getItem('systeme-solaire-record')) || 0; } catch (e) { /* stockage indisponible */ }

    // ------------------------------------------------------------ Objets 3D
    function rocher(graine, relief, detail) {
        const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, v = new THREE.Vector3();
        const s = i => { const q = Math.sin(graine * 91.7 + i * 47.3) * 43758.5; return (q - Math.floor(q)) * 2 - 1; };
        const bosses = Array.from({ length: 11 }, (_, i) => ({ d: new THREE.Vector3(s(i), s(i + 20), s(i + 40)).normalize(), f: s(i + 60) * relief, l: 2.5 + 5 * Math.abs(s(i + 80)) }));
        for (let i = 0; i < p.count; i++) {
            v.fromBufferAttribute(p, i).normalize();
            let r = 1;
            bosses.forEach(b => { r += b.f * Math.exp((v.dot(b.d) - 1) * b.l); });
            r += 0.035 * Math.sin(v.x * 13 + graine) * Math.sin(v.y * 11) * Math.sin(v.z * 12);
            p.setXYZ(i, v.x * r, v.y * r, v.z * r);
        }
        g.computeVertexNormals();
        return g;
    }
    function preparer() {
        const mat = (couleur, o) => new THREE.MeshStandardMaterial(Object.assign({ color: Rendu.coul(couleur), roughness: 0.95, metalness: 0, flatShading: true, emissive: Rendu.coul('#ff6a30'), emissiveIntensity: 0 }, o));
        formes.rochers = [1, 2, 3, 4].map(i => rocher(i, 0.42, 3));
        formes.grand = rocher(9, 0.3, 5);
        formes.eclats = [5, 6, 7, 8].map(i => rocher(i, 0.5, 2));
        formes.mat = {
            roche: () => mat('#a08a74'), petit: () => mat('#b89a7c'), fer: () => mat('#c9a27c', { metalness: 0.75, roughness: 0.38 }),
            comete: () => mat('#bfe6ff', { roughness: 0.4, emissive: Rendu.coul('#6fc3ff'), emissiveIntensity: 0.5 }),
            colosse: () => mat('#7d5a4c', { flatShading: false, bumpMap: Rendu.tex('textures/2k_moon.jpg'), bumpScale: 0.09, map: Rendu.tex('textures/2k_mercury.jpg') }),
            debris: () => mat('#e9e4d6', { metalness: 0.4, roughness: 0.5 })
        };
        // Débris : un vieux satellite, corps, panneau cassé et antenne
        const boite = new THREE.BoxGeometry(0.62, 0.62, 0.9), aile = new THREE.BoxGeometry(1.25, 0.05, 0.56), mAile = new THREE.MeshStandardMaterial({ color: Rendu.coul('#2c57c9'), roughness: 0.35, metalness: 0.3 });
        formes.debris = m => {
            const g = new THREE.Group(), c = new THREE.Mesh(boite, m), a = new THREE.Mesh(aile, mAile), b = new THREE.Mesh(aile, mAile);
            a.position.x = 1; b.position.set(-0.82, 0.22, 0); b.rotation.z = -0.7; b.scale.x = 0.65;
            g.add(c, a, b);
            return g;
        };
    }
    function creerStation() {
        const g = new THREE.Group(), blanc = new THREE.MeshStandardMaterial({ color: Rendu.coul('#f1ece0'), roughness: 0.45, metalness: 0.2 }), sombre = new THREE.MeshStandardMaterial({ color: Rendu.coul('#596178'), roughness: 0.5, metalness: 0.5 });
        const bleu = new THREE.MeshStandardMaterial({ color: Rendu.coul('#2a55d6'), roughness: 0.3, metalness: 0.4, emissive: Rendu.coul('#1b3fae'), emissiveIntensity: 0.35 });
        const lueur = new THREE.MeshBasicMaterial({ color: Rendu.coul('#8fe3ff', 2.4) });
        const ajout = (geo, m, x, y, z, rz) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); if (rz) o.rotation.z = rz; g.add(o); return o; };
        // +x : vers l'espace (canon), y : le long de l'orbite
        ajout(new THREE.CylinderGeometry(0.27, 0.27, 1.05, 20), blanc, 0, 0, 0, Math.PI / 2);
        ajout(new THREE.CylinderGeometry(0.2, 0.2, 1.3, 16), blanc, -0.1, 0, 0);
        ajout(new THREE.SphereGeometry(0.27, 20, 12), sombre, -0.55, 0, 0);
        ajout(new THREE.CylinderGeometry(0.1, 0.16, 0.6, 14), sombre, 0.76, 0, 0, -Math.PI / 2);
        g.userData.bouche = ajout(new THREE.SphereGeometry(0.105, 12, 8), lueur, 1.06, 0, 0);
        ajout(new THREE.BoxGeometry(0.1, 3.4, 0.1), sombre, -0.1, 0, 0);
        [-1, 1].forEach(q => [0, 1].forEach(j => {
            ajout(new THREE.BoxGeometry(0.98, 0.42, 0.03), bleu, -0.1, q * (1.02 + j * 0.5), 0.02);
            [-0.24, 0, 0.24].forEach(d => ajout(new THREE.BoxGeometry(0.02, 0.42, 0.045), sombre, -0.1 + d, q * (1.02 + j * 0.5), 0.02));
        }));
        g.scale.setScalar(0.92);
        return g;
    }

    // Particules : un seul nuage de points recyclé
    const NP = 1400;
    const P = { x: new Float32Array(NP * 3), v: new Float32Array(NP * 3), c: new Float32Array(NP * 3), d: new Float32Array(NP * 2), vie: new Float32Array(NP), duree: new Float32Array(NP), taille: new Float32Array(NP), i: 0 };
    function emettre(x, y, z, vx, vy, vz, couleur, duree, taille) {
        const i = P.i; P.i = (i + 1) % NP;
        P.x.set([x, y, z], i * 3); P.v.set([vx, vy, vz], i * 3); P.c.set([couleur.r, couleur.g, couleur.b], i * 3);
        P.vie[i] = P.duree[i] = duree; P.taille[i] = taille;
    }
    const chaud = Rendu.coul('#ff9a45', 2.6), clair = Rendu.coul('#ffe2a8', 3), froid = Rendu.coul('#8fd8ff', 2.2), pous = Rendu.coul('#b89a80', 0.9), vert = Rendu.coul('#7ff0a8', 2.2);
    function gerbe(x, y, n, force, couleur, taille, duree) {
        for (let k = 0; k < n; k++) {
            const a = Math.random() * 6.283, u = Math.random() * 2 - 1, q = Math.sqrt(1 - u * u), f = force * (0.25 + Math.random());
            emettre(x, y, 0, Math.cos(a) * q * f, Math.sin(a) * q * f, u * f, couleur, duree * (0.5 + Math.random() * 0.8), taille * (0.5 + Math.random()));
        }
    }
    function creerParticules() {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(P.x, 3)); g.setAttribute('teinte', new THREE.BufferAttribute(P.c, 3)); g.setAttribute('dose', new THREE.BufferAttribute(P.d, 2));
        const m = new THREE.ShaderMaterial({
            uniforms: { uH: { value: 800 } }, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
            vertexShader: `attribute vec3 teinte; attribute vec2 dose; uniform float uH; varying vec3 vC;
                void main(){ vC=teinte*dose.x; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=dose.x>0.?max(1.,dose.y*uH/-p.z):0.; }`,
            fragmentShader: 'varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vC*pow(max(0.,1.-d),1.6),1.); }'
        });
        const o = new THREE.Points(g, m);
        o.frustumCulled = false; o.renderOrder = 5;
        return o;
    }
    function majParticules(dt) {
        for (let i = 0; i < NP; i++) {
            if (P.vie[i] <= 0) { P.d[i * 2] = 0; continue; }
            P.vie[i] -= dt;
            const k = Math.max(0, P.vie[i] / P.duree[i]), j = i * 3, f = 1 - dt * 0.9;
            P.v[j] *= f; P.v[j + 1] *= f; P.v[j + 2] *= f;
            P.x[j] += P.v[j] * dt; P.x[j + 1] += P.v[j + 1] * dt; P.x[j + 2] += P.v[j + 2] * dt;
            P.d[i * 2] = k * k; P.d[i * 2 + 1] = P.taille[i] * (0.4 + 0.6 * k);
        }
        const a = particules.geometry.attributes;
        a.position.needsUpdate = a.teinte.needsUpdate = a.dose.needsUpdate = true;
    }

    // ------------------------------------------------------------- Mise en place
    function init(canvas) {
        scene.add(Rendu.ciel(0.42));
        const l = new THREE.DirectionalLight(Rendu.coul('#fff1dc'), 3.1);
        l.position.copy(soleil.value);
        scene.add(l, new THREE.AmbientLight(Rendu.coul('#41598f'), 0.55));
        terre = Rendu.terre(TERRE, soleil);
        terre.groupe.rotation.set(0.35, -1.2, 0.2);
        scene.add(terre.groupe);
        preparer();
        station = creerStation();
        scene.add(station);
        coque = new THREE.Mesh(new THREE.SphereGeometry(1.75, 32, 20), new THREE.ShaderMaterial({
            vertexShader: Rendu.SOMMETS_MONDE, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            fragmentShader: 'varying vec3 vN; varying vec3 vP; void main(){ float k=pow(1.-abs(dot(normalize(vN),normalize(cameraPosition-vP))),2.2); gl_FragColor=vec4(vec3(.25,.75,1.2)*k*1.4,1.); }'
        }));
        scene.add(coque);

        // Orbite de la station, en pointillé
        const cercle = [];
        for (let i = 0; i <= 180; i++) cercle.push(new THREE.Vector3(Math.cos(i / 90 * Math.PI) * ORBITE, Math.sin(i / 90 * Math.PI) * ORBITE, 0));
        anneau = new THREE.Line(new THREE.BufferGeometry().setFromPoints(cercle), new THREE.LineDashedMaterial({ color: Rendu.coul('#8fb4ff', 0.7), dashSize: 0.14, gapSize: 0.2, transparent: true, opacity: 0.6, depthWrite: false }));
        anneau.computeLineDistances();
        scene.add(anneau);

        tirs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.065, 0.065, 0.85, 8), new THREE.MeshBasicMaterial({ color: Rendu.coul('#aef0ff', 3) }), 90);
        tirs.frustumCulled = false; tirs.count = 0;
        scene.add(tirs);
        particules = creerParticules();
        scene.add(particules);

        const uni = { uR: { value: 0 }, uF: { value: 0 } };
        ondeMesh = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShaderMaterial({
            uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            vertexShader: 'varying vec2 vQ; void main(){ vQ=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
            fragmentShader: `varying vec2 vQ; uniform float uR; uniform float uF;
                void main(){ float d=length(vQ)-uR; float k=exp(-abs(d)*2.6)+(d<0.?exp(d*.38)*.22:0.); gl_FragColor=vec4(vec3(.4,.85,1.3)*k*uF,1.); }`
        }));
        ondeMesh.visible = false;
        scene.add(ondeMesh);
        eclair = new THREE.PointLight(Rendu.coul('#ff9a50'), 0, 26, 2);
        scene.add(eclair);

        commandes(canvas);
        ajuster();
        window.addEventListener('resize', ajuster);
        partie = new Partie(1);
        placerStation();
    }

    function ajuster() {
        const w = window.innerWidth, h = window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        // On garde au moins 12 unités visibles autour de la Terre, dans les deux sens
        const t = Math.tan(camera.fov * Math.PI / 360), D = Math.max(12.4 / t, 11.2 / (t * camera.aspect));
        base.set(0, -D * 0.34, D * 0.95);
        if (particules) particules.material.uniforms.uH.value = Rendu.canvas.height / (2 * t);
    }

    // ----------------------------------------------------------------- Commandes
    function viser(ev) {
        souris.set(ev.clientX / window.innerWidth * 2 - 1, 1 - ev.clientY / window.innerHeight * 2);
        rayon.setFromCamera(souris, camera);
        if (rayon.ray.intersectPlane(plan, point)) entree.angle = Math.atan2(point.y, point.x);
    }
    function commandes(canvas) {
        const actif = () => App.vue === 'jeu' && etat === 'jeu';
        canvas.addEventListener('pointermove', ev => { if (actif()) viser(ev); });
        canvas.addEventListener('pointerdown', ev => {
            if (!actif()) return;
            viser(ev);
            if (ev.button === 2) entree.onde = true;
            else entree.tir = entree.coup = true;
        });
        window.addEventListener('pointerup', ev => { if (ev.button !== 2) entree.tir = touches.has('tir'); });
        window.addEventListener('pointercancel', () => { entree.tir = false; });
        canvas.addEventListener('contextmenu', ev => { if (App.vue === 'jeu') ev.preventDefault(); });

        const cles = { ArrowLeft: 'gauche', q: 'gauche', a: 'gauche', ArrowRight: 'droite', d: 'droite', ' ': 'tir', e: 'onde', Shift: 'onde' };
        const sens = () => { entree.sens = (touches.has('gauche') ? 1 : 0) - (touches.has('droite') ? 1 : 0); if (entree.sens) entree.angle = null; };
        window.addEventListener('keydown', ev => {
            if (App.vue !== 'jeu' || ev.ctrlKey || ev.metaKey || ev.altKey) return;
            const c = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
            if ((c === 'Escape' || c === 'p') && !ev.repeat) { if (etat === 'jeu') mettreEnPause(); else if (etat === 'pause') reprendre(); return; }
            if (etat !== 'jeu' || !cles[c]) return;
            ev.preventDefault();
            if (cles[c] === 'onde') { if (!ev.repeat) entree.onde = true; return; }
            touches.add(cles[c]);
            if (cles[c] === 'tir') entree.tir = entree.coup = true;
            sens();
        });
        window.addEventListener('keyup', ev => {
            const c = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
            if (!cles[c]) return;
            touches.delete(cles[c]);
            if (cles[c] === 'tir') entree.tir = false;
            sens();
        });
        $('jeu-onde').addEventListener('click', () => { entree.onde = true; $('jeu-onde').blur(); });
        $('jeu-pause').addEventListener('click', mettreEnPause);
        const suspendre = () => { if (etat === 'jeu' && App.vue === 'jeu') mettreEnPause(); };
        document.addEventListener('visibilitychange', () => { if (document.hidden) suspendre(); });
        window.addEventListener('blur', suspendre);
    }

    // -------------------------------------------------------------------- Écrans
    function ecran(html, actions) {
        const e = $('jeu-ecran');
        e.hidden = false;
        e.innerHTML = html + '<div class="actions">' + actions.map((a, i) => `<button class="bouton${i ? '' : ' plein'}">${a[0]}</button>`).join('') + '</div>';
        e.querySelectorAll('.actions button').forEach((b, i) => b.addEventListener('click', actions[i][1]));
        e.querySelector('.actions button').focus({ preventScroll: true });
        document.body.classList.remove('partie');
        $('jeu-onde').hidden = $('jeu-pause').hidden = true;
    }
    const REGLES = `<dl class="jeu-regles">
        <dt>Viser</dt><dd>Souris, doigt ou flèches</dd><dt>Tirer</dt><dd>Clic maintenu ou Espace</dd>
        <dt>Onde de choc</dt><dd>Clic droit, E ou le bouton</dd><dt>Pause</dt><dd>P ou Échap</dd></dl>`;
    function accueil() {
        etat = 'accueil';
        nettoyer();
        partie = new Partie(1);
        $('jeu-hud').hidden = true; $('jeu-boss').hidden = true;
        ecran(`<h2>Défense orbitale</h2><p>La station tourne autour de la Terre et suit votre pointeur. Détruisez tout ce qui tombe avant l'impact. Un colosse arrive toutes les cinq vagues.</p>${REGLES}${record ? `<p class="meilleur">Votre record : ${nb(record)} points</p>` : ''}`,
            [['Commencer', commencer]]);
    }
    function commencer() {
        Son.reveiller();
        nettoyer();
        partie = new Partie();
        etat = 'jeu';
        entree.angle = null; entree.tir = entree.onde = false; entree.sens = 0; touches.clear();
        secousse = ralenti = alerte = 0;
        $('jeu-ecran').hidden = true;
        ['jeu-hud', 'jeu-onde', 'jeu-pause'].forEach(i => { $(i).hidden = false; });
        document.body.classList.add('partie');
        if (document.activeElement) document.activeElement.blur();
        hud(true);
    }
    function mettreEnPause() {
        etat = 'pause';
        entree.tir = false; touches.clear(); entree.sens = 0;
        ecran(`<h2>Pause</h2>${REGLES}`, [['Reprendre', reprendre], ['Abandonner', accueil]]);
    }
    function reprendre() {
        etat = 'jeu';
        $('jeu-ecran').hidden = true;
        $('jeu-onde').hidden = $('jeu-pause').hidden = false;
        document.body.classList.add('partie');
        if (document.activeElement) document.activeElement.blur();
    }
    function finir() {
        etat = 'fin';
        const neuf = partie.points > record;
        if (neuf) { record = partie.points; try { localStorage.setItem('systeme-solaire-record', record); } catch (e) { /* idem */ } }
        setTimeout(() => {
            if (etat !== 'fin') return;
            $('jeu-hud').hidden = true; $('jeu-boss').hidden = true;
            ecran(`<h2>La Terre est perdue</h2><p class="jeu-resultat">${nb(partie.points)}</p><p>${partie.vague > 1 ? `${partie.vague - 1} vague${partie.vague > 2 ? 's' : ''} repoussée${partie.vague > 2 ? 's' : ''}` : 'Tombée à la première vague'}, ${partie.detruits} objets détruits, meilleure série de ${Math.round(partie.meilleureSerie)}.</p><p class="meilleur">${neuf ? 'Nouveau record !' : 'Record : ' + nb(record) + ' points'}</p>`,
                [['Rejouer', commencer], ["Retour à l'accueil", accueil]]);
        }, 1900);
    }
    function annoncer(titre, sous) {
        const a = $('jeu-annonce');
        a.innerHTML = titre + (sous ? `<small>${sous}</small>` : '');
        a.classList.remove('joue'); void a.offsetWidth; a.classList.add('joue');
    }
    function flotter(x, y, texte, couleur) {
        if (document.querySelectorAll('.points-flottants').length > 14) return;
        point.set(x, y, 0).project(camera);
        const s = document.createElement('span');
        s.className = 'points-flottants';
        s.textContent = texte;
        s.style.cssText = `transform:translate(${((point.x + 1) / 2 * window.innerWidth).toFixed(0)}px,${(Math.max(170, (1 - point.y) / 2 * window.innerHeight)).toFixed(0)}px);color:${couleur}`;
        s.addEventListener('animationend', () => s.remove());
        $('vue-jeu').appendChild(s);
    }
    const vus = {};
    function ecrire(id, texte, propriete) { if (vus[id] !== texte) { vus[id] = texte; $(id)[propriete || 'textContent'] = texte; } }
    function hud(tout) {
        if (tout) Object.keys(vus).forEach(k => delete vus[k]);
        ecrire('jeu-points', nb(partie.points));
        ecrire('jeu-multi', partie.multi > 1 ? '×' + partie.multi : '');
        ecrire('jeu-vague', partie.vague ? 'Vague ' + partie.vague : 'Préparez-vous');
        ecrire('jeu-terre', Math.ceil(partie.terre) + ' %');
        const b = [];
        ['triple', 'rapide'].forEach(k => { if (partie.effets[k] > 0) b.push(`${BONUS[k].nom} ${Math.ceil(partie.effets[k])} s`); });
        if (partie.station.bouclier) b.push('Bouclier actif');
        ecrire('jeu-bonus', b.join(', '));
        document.querySelector('.jeu-terre').classList.toggle('critique', partie.terre < 35);
        const o = $('jeu-onde');
        o.style.setProperty('--charge', partie.charge.toFixed(3));
        o.classList.toggle('prete', partie.charge >= 1);
        const boss = partie.boss;
        $('jeu-boss').hidden = !boss;
        if (boss) document.querySelector('#jeu-boss b').style.width = Math.max(0, boss.vie / boss.vieMax * 100) + '%';
    }

    // ---------------------------------------------------------- Événements du moteur
    function traiter(ev) {
        const s = ev.genre ? TYPES[ev.genre] : null;
        if (ev.type === 'tir') { entree.coup = false; Son.tir(); }
        else if (ev.type === 'touche') { Son.touche(); gerbe(ev.x, ev.y, 4, 4, clair, 0.3, 0.3); }
        else if (ev.type === 'detruit') {
            const gros = ev.genre === 'colosse', t = gros ? 3 : ev.r > 0.7 ? 1.3 : 0.5;
            Son.explosion(t);
            gerbe(ev.x, ev.y, gros ? 170 : ev.r > 0.7 ? 34 : 16, gros ? 11 : 5.5, ev.genre === 'comete' ? froid : chaud, gros ? 1.1 : 0.6, gros ? 1.4 : 0.65);
            gerbe(ev.x, ev.y, gros ? 90 : 12, gros ? 7 : 3, pous, 0.4, 1.1);
            emettre(ev.x, ev.y, 0, 0, 0, 0, clair, gros ? 0.6 : 0.22, ev.r * 5);
            eclairer(ev.x, ev.y, 3 + t * 5);
            flotter(ev.x, ev.y, '+' + nb(ev.gain), ev.genre === 'colosse' ? '#ffc04d' : '#fff4df');
            secousse = Math.min(1, secousse + (gros ? 0.9 : t * 0.07));
            if (gros && !reduit) ralenti = 0.9;
        } else if (ev.type === 'impact') {
            Son.impact();
            const d = Math.hypot(ev.x, ev.y), x = ev.x / d * TERRE, y = ev.y / d * TERRE;
            for (let k = 0; k < 46; k++) { const a = Math.atan2(y, x) + (Math.random() - 0.5) * 2.1, f = 2 + Math.random() * 6; emettre(x, y, Math.random() - 0.5, Math.cos(a) * f, Math.sin(a) * f, (Math.random() - 0.5) * 3, Math.random() < 0.5 ? chaud : clair, 0.5 + Math.random() * 0.7, 0.75); }
            emettre(x, y, 0.5, 0, 0, 0, chaud, 0.55, 5 + ev.r * 3);
            eclairer(x, y, 14);
            secousse = Math.min(1, secousse + 0.28 + s.degats / 60);
            alerte = 1;
            flotter(x, y, '−' + Math.round(ev.degats) + ' %', '#ff7a5c');
        } else if (ev.type === 'vague') {
            Son.vague();
            const quoi = { 1: 'Les premiers rochers arrivent', 2: 'Des satellites hors service se mêlent aux rochers', 3: 'Attention aux comètes, très rapides', 4: 'Les blocs de fer encaissent sept tirs' }[ev.n];
            annoncer('Vague ' + ev.n, ev.boss ? 'Un colosse approche' : quoi);
        } else if (ev.type === 'repoussee') { Son.bonus(); annoncer('Vague repoussée', `Prime de protection : ${nb(ev.prime)} points`); }
        else if (ev.type === 'bonus') { Son.bonus(); gerbe(ev.x, ev.y, 26, 4, ev.genre === 'soin' ? vert : froid, 0.45, 0.6); flotter(ev.x, ev.y, ev.nom, TEINTES[ev.genre]); }
        else if (ev.type === 'onde') { Son.onde(); secousse = Math.min(1, secousse + 0.3); }
        else if (ev.type === 'choc') { Son.impact(); secousse = Math.min(1, secousse + 0.4); gerbe(ev.x, ev.y, 30, 6, clair, 0.5, 0.5); flotter(ev.x, ev.y, 'Station sonnée', '#ff7a5c'); }
        else if (ev.type === 'bouclier') { Son.onde(); gerbe(ev.x, ev.y, 40, 7, froid, 0.5, 0.6); }
        else if (ev.type === 'fin') { Son.fin(); secousse = 1; for (let k = 0; k < 5; k++) { const a = k * 1.3; gerbe(Math.cos(a) * 3, Math.sin(a) * 3, 46, 8, chaud, 1, 1.4); } finir(); }
    }
    function eclairer(x, y, force) { eclair.position.set(x, y, 2.5); eclair.intensity = Math.max(eclair.intensity, force); }

    // ------------------------------------------------------------- Affichage 3D
    function placerStation() {
        const S = partie.station;
        station.position.set(Math.cos(S.angle) * ORBITE, Math.sin(S.angle) * ORBITE, 0);
        station.rotation.set(0, 0, S.angle);
        station.rotateX(Math.max(-0.5, Math.min(0.5, S.vitesse * 0.09)));
        coque.visible = S.bouclier;
        coque.position.copy(station.position);
        const sonne = S.bloquee > 0;
        station.visible = !sonne || Math.floor(S.bloquee * 14) % 2 === 0;
        station.userData.bouche.scale.setScalar(S.attente > 0.05 ? 1.7 : 1);
    }
    function creerCorps(e) {
        const m = formes.mat[e.genre](), g = new THREE.Group();
        let o;
        if (e.genre === 'debris') o = formes.debris(m);
        else o = new THREE.Mesh(e.genre === 'colosse' ? formes.grand : (e.genre === 'petit' ? formes.eclats : formes.rochers)[e.variante], m);
        o.scale.setScalar(e.genre === 'debris' ? 0.62 : e.r);
        g.add(o);
        g.userData = { o, m, axe: new THREE.Vector3(...e.axe).normalize(), fumee: 0, base: m.emissiveIntensity };
        scene.add(g);
        return g;
    }
    function majCorps(dt) {
        const vivants = new Set();
        for (const e of partie.ennemis) {
            vivants.add(e.id);
            let g = corps.get(e.id);
            if (!g) { g = creerCorps(e); corps.set(e.id, g); }
            const u = g.userData, d = Math.hypot(e.x, e.y), chaleur = e.genre === 'colosse' ? 0 : Math.max(0, 1 - (d - TERRE) / 2.6);
            g.position.set(e.x, e.y, 0);
            u.o.quaternion.setFromAxisAngle(u.axe, e.rot);
            u.m.emissiveIntensity = u.base + chaleur * 1.6 + (e.touche > 0 ? (e.genre === 'colosse' ? 0.22 : 1.5) : 0);
            u.fumee -= dt;
            const v = Math.hypot(e.vx, e.vy) || 1;
            if (u.fumee <= 0 && (e.genre === 'comete' || chaleur > 0.05)) {
                u.fumee = 0.022;
                const c = chaleur > 0.05 ? chaud : froid, q = e.r * 0.5;
                emettre(e.x - e.vx / v * q + (Math.random() - 0.5) * q, e.y - e.vy / v * q + (Math.random() - 0.5) * q, (Math.random() - 0.5) * q, e.vx * 0.12 + (Math.random() - 0.5), e.vy * 0.12 + (Math.random() - 0.5), 0, c, chaleur > 0.05 ? 0.4 : 0.85, e.r * 1.7);
            }
        }
        corps.forEach((g, id) => { if (!vivants.has(id)) { scene.remove(g); g.userData.m.dispose(); corps.delete(id); } });
    }
    function majPastilles() {
        const vivants = new Set();
        partie.bonus.forEach(b => {
            vivants.add(b.id);
            let s = pastilles.get(b.id);
            if (!s) {
                s = document.createElement('span');
                s.className = 'pastille';
                s.style.setProperty('--c', TEINTES[b.genre]);
                s.innerHTML = `<svg viewBox="-14 -14 28 28" aria-hidden="true"><path d="${SYMBOLES[b.genre]}"/></svg>`;
                $('vue-jeu').appendChild(s);
                pastilles.set(b.id, s);
            }
            if (b.x === undefined) return;
            point.set(b.x, b.y, 0).project(camera);
            s.style.transform = `translate(${((point.x + 1) / 2 * window.innerWidth).toFixed(1)}px,${((1 - point.y) / 2 * window.innerHeight).toFixed(1)}px)`;
            s.style.opacity = b.reste < 2.5 && Math.floor(b.reste * 7) % 2 ? 0.25 : 1;
        });
        pastilles.forEach((s, id) => { if (!vivants.has(id)) { s.remove(); pastilles.delete(id); } });
    }
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), U = new THREE.Vector3(1, 1, 1), W = new THREE.Vector3();
    function majTirs() {
        const n = Math.min(90, partie.tirs.length);
        for (let i = 0; i < n; i++) {
            const t = partie.tirs[i];
            Q.setFromAxisAngle(Z, Math.atan2(t.vy, t.vx) - Math.PI / 2);
            tirs.setMatrixAt(i, M.compose(W.set(t.x, t.y, 0), Q, U));
        }
        tirs.count = n;
        tirs.instanceMatrix.needsUpdate = true;
    }
    function nettoyer() {
        corps.forEach(g => { scene.remove(g); g.userData.m.dispose(); });
        corps.clear();
        pastilles.forEach(s => s.remove());
        pastilles.clear();
        document.querySelectorAll('.points-flottants').forEach(s => s.remove());
        P.vie.fill(0);
        ondeMesh.visible = false;
    }

    let t = 0;
    function maj(dt) {
        t += dt;
        let pas = dt;
        if (ralenti > 0) { ralenti -= dt; pas = dt * 0.35; }
        if (etat === 'jeu') {
            // Deux sous-pas si l'image est lente : le jeu reste juste à 20 images par seconde
            const n = pas > 0.03 ? 2 : 1;
            for (let i = 0; i < n; i++) { partie.maj(pas / n, { angle: entree.angle, sens: entree.sens, tir: entree.tir || entree.coup, onde: entree.onde }); entree.onde = false; }
            const liste = partie.evenements.splice(0);
            liste.forEach(traiter);
            hud();
        } else if (etat === 'accueil') {
            partie.station.angle += dt * 0.35;
            partie.station.vitesse = 0.35;
        }
        if (etat !== 'pause') {
            placerStation(); majCorps(pas); majTirs(); majParticules(pas);
            terre.surface.rotation.y += pas * 0.02;
            terre.nuages.rotation.y += pas * 0.028;
        }
        majPastilles();
        alerte = Math.max(0, alerte - dt * 1.4);
        terre.surface.material.uniforms.uAlerte.value = alerte * 1.6 + (partie.terre < 35 && etat === 'jeu' ? 0.25 + 0.2 * Math.sin(t * 5) : 0);
        eclair.intensity = Math.max(0, eclair.intensity - dt * 40);
        ondeMesh.visible = !!partie.onde;
        if (partie.onde) { ondeMesh.material.uniforms.uR.value = partie.onde.r; ondeMesh.material.uniforms.uF.value = Math.max(0, 1 - partie.onde.r / 22) * 1.6; }

        // Caméra : très légère dérive, plus les secousses
        secousse = Math.max(0, secousse - dt * 1.5);
        const s = reduit ? 0 : secousse * secousse * 0.9, dx = reduit ? 0 : souris.x * 0.7, dy = reduit ? 0 : souris.y * 0.5;
        camera.position.set(base.x + dx + (Math.random() - 0.5) * s, base.y + dy + (Math.random() - 0.5) * s, base.z);
        camera.up.set(0, 1, 0);
        camera.lookAt((Math.random() - 0.5) * s * 0.5, -0.2 + (Math.random() - 0.5) * s * 0.5, 0);
    }

    return {
        init, maj, scene, camera, options: { expo: 1.05, seuil: 1.1 },
        entrer() { ajuster(); if (etat === 'accueil' || etat === 'fin') accueil(); else mettreEnPause(); },
        quitter() { if (etat === 'jeu') mettreEnPause(); document.body.classList.remove('partie'); },
        get partie() { return partie; }, get etat() { return etat; }, entree, commencer
    };
})();
