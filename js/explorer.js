// ============================================================================
// EXPLORER : le système solaire à la date choisie, et les vols vers chaque astre
// ============================================================================
const Explorer = (() => {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(48, 1, 0.05, 4000);
    const uSoleil = { value: new THREE.Vector3(0, 0, 0) };
    const astres = {};                       // id -> { groupe, incline, mesh, rayon, orbite, ... }
    const etiquettes = {};
    const lignes = new THREE.Group();
    let soleil, ciel, controls, pivotLune, ceintures = [];

    let jours = (Date.now() - J2000_MS) / MS_PER_DAY;
    let vitesse = 3, lecture = true, vitesseAvantFocus = null;
    let focus = null, vol = null, decalage = { x: 0, y: 0 }, decalageVoulu = { x: 0, y: 0 };
    let montrerNoms = true, dernierePosition = new THREE.Vector3();
    const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const VUE_LARGE = new THREE.Vector3(18, 46, 104);

    // ------------------------------------------------------------ Construction
    function ligneOrbite(p) {
        const pts = orbitPoints(p, 320);
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        geo.setAttribute('part', new THREE.BufferAttribute(Float32Array.from(pts, (_, i) => i / 320), 1));
        const mat = new THREE.ShaderMaterial({
            uniforms: { uC: { value: Rendu.coul(COULEURS[p.id]) }, uTete: { value: 0 }, uForce: { value: 1 } },
            vertexShader: 'attribute float part; varying float vA; void main(){ vA=part; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
            fragmentShader: `
                uniform vec3 uC; uniform float uTete; uniform float uForce; varying float vA;
                void main(){
                    float derriere=fract(uTete-vA);
                    float a=.10+.95*pow(1.-derriere,5.);
                    gl_FragColor=vec4(uC*a*uForce,1.);
                }`,
            transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
        });
        const l = new THREE.Line(geo, mat);
        l.frustumCulled = false;
        return l;
    }

    function ceinture(n, rMin, rMax, epaisseur, couleur, taille) {
        const a = new Float32Array(n * 3), b = new Float32Array(n * 2);
        for (let i = 0; i < n; i++) {
            const centre = (Math.random() + Math.random()) / 2;
            a.set([rMin + (rMax - rMin) * centre, Math.random() * Math.PI * 2, (Math.random() - 0.5) * epaisseur], i * 3);
            b.set([0.4 + Math.random() * Math.random() * 1.6, Math.random()], i * 2);
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(a, 3)); // rayon (UA), angle, hauteur
        geo.setAttribute('aspect', new THREE.BufferAttribute(b, 2));
        const pts = new THREE.Points(geo, new THREE.ShaderMaterial({
            uniforms: { uJ: { value: 0 }, uReel: { value: 0 }, uC: { value: Rendu.coul(couleur) }, uH: { value: 800 }, uTaille: { value: taille } },
            vertexShader: `
                attribute vec2 aspect; uniform float uJ; uniform float uReel; uniform float uH; uniform float uTaille; varying float vF;
                void main(){
                    float r=position.x; float an=position.y+6.2831853*uJ/(365.2569*pow(r,1.5));
                    float d=uReel>.5?r*15.:16.*sqrt(r);
                    vec4 m=modelViewMatrix*vec4(d*cos(an),position.z*d,-d*sin(an),1.);
                    gl_Position=projectionMatrix*m;
                    float px=uTaille*aspect.x*uH/-m.z;
                    gl_PointSize=clamp(px,1.3,9.);
                    vF=(.45+.55*aspect.y)*min(1.,px/1.3);
                }`,
            fragmentShader: `
                uniform vec3 uC; varying float vF;
                void main(){ vec2 q=gl_PointCoord-.5; float d=length(q)*2.; if(d>1.) discard;
                    gl_FragColor=vec4(uC*vF*(1.-d*.6)*(.75-q.y*.8),1.); }`,
            transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
        }));
        pts.frustumCulled = false;
        return pts;
    }

    function init(canvas) {
        ciel = Rendu.ciel(0.6);
        soleil = Rendu.soleil(4);
        soleil.userData.boule.userData.id = 'soleil';
        scene.add(ciel, soleil, lignes);
        scene.add(new THREE.PointLight(0xfff1dc, 2.1, 0, 0), new THREE.AmbientLight(0x8fa4d8, 0.035));
        astres.soleil = { groupe: soleil, mesh: soleil.userData.boule, rayon: 4 };

        planetsData.forEach(p => {
            const groupe = new THREE.Group(), incline = new THREE.Group();
            const rayon = displayRadius(p.diameter);
            incline.rotation.z = deg2rad(p.tilt);
            groupe.add(incline);
            const o = { groupe, incline, rayon, ua: p.a, angle: Math.random() * 6 };
            if (p.id === 'terre') {
                const t = Rendu.terre(rayon, uSoleil);
                incline.add(t.groupe);
                o.mesh = t.surface; o.nuages = t.nuages;
            } else {
                const t = Rendu.planete(p.id, rayon, uSoleil);
                incline.add(t.mesh);
                if (t.air) groupe.add(t.air);
                o.mesh = t.mesh;
            }
            if (p.id === 'saturne') incline.add(Rendu.anneaux(rayon, uSoleil, groupe.position));
            o.mesh.userData.id = p.id;
            o.orbite = ligneOrbite(p);
            lignes.add(o.orbite);
            scene.add(groupe);
            astres[p.id] = o;
        });

        pivotLune = new THREE.Group();
        const lune = Rendu.planete('lune', 0.27, uSoleil).mesh;
        lune.position.x = 2.4;
        lune.userData.id = 'lune';
        pivotLune.add(lune);
        astres.terre.groupe.add(pivotLune);
        astres.lune = { groupe: lune, mesh: lune, rayon: 0.27 };

        ceintures = [ceinture(5200, 2.06, 3.4, 0.09, '#c9b79c', 0.16), ceinture(2600, 39, 49, 0.12, '#9db4e0', 0.26)];
        ceintures.forEach(c => scene.add(c));

        controls = new THREE.OrbitControls(camera, canvas);
        controls.enableDamping = true;
        controls.dampingFactor = 0.06;
        controls.enablePan = false;
        controls.autoRotateSpeed = 0.25;
        controls.rotateSpeed = 0.6;
        limitesLarges();
        camera.position.copy(VUE_LARGE);

        const conteneur = document.getElementById('etiquettes');
        Object.keys(astres).forEach(id => {
            const el = document.createElement('button');
            el.className = 'etiquette';
            el.tabIndex = -1;
            el.textContent = astre(id).name;
            el.addEventListener('click', () => { if (App.vue === 'explorer') viser(id); });
            conteneur.appendChild(el);
            etiquettes[id] = el;
        });

        brancherPointeur(canvas);
        placer(jours);
    }

    function limitesLarges() {
        controls.minDistance = 9;
        controls.maxDistance = distanceMode === 'real' ? 900 : 260;
    }

    // Clic sur un astre, sans le confondre avec un glissement de caméra
    function brancherPointeur(canvas) {
        const rayon = new THREE.Raycaster(), p = new THREE.Vector2();
        let depart = null;
        const cible = e => {
            p.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2);
            rayon.setFromCamera(p, camera);
            const t = rayon.intersectObjects(Object.values(astres).map(a => a.mesh))[0];
            return t ? t.object.userData.id : null;
        };
        canvas.addEventListener('pointerdown', e => { depart = [e.clientX, e.clientY]; });
        canvas.addEventListener('pointerup', e => {
            if (App.vue !== 'explorer' || !depart) return;
            if (Math.hypot(e.clientX - depart[0], e.clientY - depart[1]) < 6) {
                const id = cible(e);
                if (id && id !== focus) viser(id);
            }
            depart = null;
        });
        canvas.addEventListener('pointermove', e => {
            if (App.vue === 'explorer' && e.buttons === 0) canvas.style.cursor = cible(e) ? 'pointer' : 'grab';
        });
    }

    // ----------------------------------------------------------- Mécanique
    function placer(t) {
        planetsData.forEach(p => {
            const o = astres[p.id];
            const pos = eclipticPosition(p, t);
            o.groupe.position.copy(eclipticToScene(pos.x, pos.y, pos.z, pos.r));
            o.ua = pos.r;
            const M = deg2rad(p.L - p.longPeri) + 2 * Math.PI * t / orbitalPeriodDays(p.a);
            o.orbite.material.uniforms.uTete.value = solveKepler(M, p.e) / (2 * Math.PI);
        });
        pivotLune.rotation.y = 2 * Math.PI * (t % 27.321661) / 27.321661;
        ceintures.forEach(c => {
            c.material.uniforms.uJ.value = t;
            c.material.uniforms.uReel.value = distanceMode === 'real' ? 1 : 0;
            c.material.uniforms.uH.value = innerHeight;
        });
    }

    // La rotation propre est plafonnée : à 10 jours par seconde la Terre deviendrait floue
    function tourner(dtJours, dt) {
        const pas = periode => {
            const max = 0.5 * dt;
            return Math.max(-max, Math.min(max, 2 * Math.PI * dtJours / periode));
        };
        planetsData.forEach(p => {
            const o = astres[p.id];
            o.mesh.rotation.y += pas(p.rotationDays);
            if (o.nuages) o.nuages.rotation.y += pas(p.rotationDays) * 1.06;
        });
        soleil.userData.boule.rotation.y += 0.012 * dt;
    }

    const positionDe = id => astres[id].mesh.getWorldPosition(new THREE.Vector3());

    // --------------------------------------------------------------- Caméra
    const adoucir = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

    function viser(id) {
        const p = astre(id);
        if (!p) return;
        astres[id].groupe.updateWorldMatrix(true, false);
        const cible = positionDe(id), R = astres[id].rayon;
        const large = innerWidth > 760;
        // On arrive côté jour, légèrement de biais, pour voir le relief et le terminateur
        const versSoleil = id === 'soleil' ? new THREE.Vector3(0.5, 0.12, 1) : cible.clone().negate().normalize();
        const angle = id === 'soleil' ? 0 : id === 'saturne' ? -0.55 : -0.95;
        const dir = versSoleil.applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
        dir.y += id === 'saturne' ? 0.32 : 0.16;
        const recul = id === 'saturne' ? 7.4 : id === 'terre' ? 4.6 : id === 'soleil' ? 4.4 : 4.3;
        dir.normalize().multiplyScalar(R * recul * (large ? 1 : 1.7));

        if (focus === null) vitesseAvantFocus = vitesse;
        focus = id;
        reglerVitesse(0.04);
        vol = { t: 0, duree: reduit ? 0.01 : 2.6, pos: camera.position.clone(), cible: controls.target.clone(), arrivee: dir, id };
        controls.enabled = false;
        controls.autoRotate = false;
        decalageVoulu = large ? { x: -0.17, y: 0 } : { x: 0, y: 0.17 };
        UIExplorer.fiche(p);
    }

    function vueLarge() {
        if (vitesseAvantFocus !== null) { reglerVitesse(vitesseAvantFocus); vitesseAvantFocus = null; }
        focus = null;
        const k = distanceMode === 'real' ? 3.2 : 1;
        vol = {
            t: 0, duree: reduit ? 0.01 : 2.4, pos: camera.position.clone(), cible: controls.target.clone(),
            arrivee: VUE_LARGE.clone().multiplyScalar(k), id: null
        };
        controls.enabled = false;
        decalageVoulu = { x: 0, y: 0 };
        UIExplorer.fiche(null);
    }

    // Ouverture : la caméra part au ras du Soleil et découvre le système
    function ouverture() {
        if (reduit) return;
        camera.position.set(1.5, 0.9, 7.2);
        controls.target.set(-1.2, 0.3, 0);
        vol = { t: 0, duree: 5.2, pos: camera.position.clone(), cible: controls.target.clone(), arrivee: VUE_LARGE.clone(), id: null };
        controls.enabled = false;
    }

    function majCamera(dt) {
        const cibleFocus = focus ? positionDe(focus) : new THREE.Vector3();
        if (vol) {
            vol.t = Math.min(1, vol.t + dt / vol.duree);
            const k = adoucir(vol.t);
            const kc = adoucir(Math.min(1, vol.t * 1.25));
            const arrivee = cibleFocus.clone().add(vol.arrivee);
            controls.target.lerpVectors(vol.cible, cibleFocus, kc);
            camera.position.lerpVectors(vol.pos, arrivee, k);
            // On passe au-dessus du Soleil plutôt qu'au travers
            camera.position.y += Math.sin(Math.PI * k) * vol.pos.distanceTo(arrivee) * 0.12;
            camera.lookAt(controls.target);
            if (vol.t >= 1) {
                vol = null;
                controls.enabled = App.vue === 'explorer';
                if (focus) {
                    controls.minDistance = astres[focus].rayon * 1.5;
                    controls.maxDistance = astres[focus].rayon * 16;
                } else limitesLarges();
                controls.autoRotate = !focus && !reduit;
            }
        } else {
            if (focus) {
                const d = cibleFocus.clone().sub(dernierePosition);
                camera.position.add(d);
                controls.target.copy(cibleFocus);
            }
            controls.update();
        }
        dernierePosition.copy(cibleFocus);

        const a = 1 - Math.exp(-dt * 2.6);
        decalage.x += (decalageVoulu.x - decalage.x) * a;
        decalage.y += (decalageVoulu.y - decalage.y) * a;
        appliquerDecalage(camera, decalage.x, decalage.y);
    }

    function appliquerDecalage(cam, x, y) {
        const w = innerWidth, h = innerHeight;
        cam.aspect = w / h;
        cam.setViewOffset(w, h, x * w, y * h, w, h);
    }

    // ------------------------------------------------------------- Étiquettes
    const v = new THREE.Vector3();
    function majEtiquettes(cam, visibles, exclure) {
        const poses = [], disques = [];
        const tanDemi = Math.tan(deg2rad(cam.fov / 2));
        const infos = Object.keys(etiquettes).map(id => {
            astres[id].mesh.getWorldPosition(v);
            const d = v.distanceTo(cam.position);
            v.project(cam);
            return { id, d, x: (v.x * 0.5 + 0.5) * innerWidth, y: (0.5 - v.y * 0.5) * innerHeight, z: v.z };
        }).sort((a, b) => a.d - b.d);
        infos.forEach(o => {
            const el = etiquettes[o.id];
            const rayonPx = astres[o.id].rayon / (o.d * tanDemi) * innerHeight / 2;
            const y = o.y + rayonPx + 13;
            // Un astre plus proche masque les noms de ceux qui passent derrière lui
            const derriere = disques.some(p => Math.hypot(p.x - o.x, p.y - y) < p.r + 6);
            if (o.z <= 1) disques.push({ x: o.x, y: o.y, r: rayonPx });
            const cachee = !visibles || !montrerNoms || o.z > 1 || o.id === exclure || o.id === 'soleil' ||
                (o.id === 'lune' && o.d > 45) || rayonPx > innerHeight * 0.3 || derriere ||
                poses.some(p => Math.abs(p.x - o.x) < 58 && Math.abs(p.y - y) < 18);
            el.style.visibility = cachee ? 'hidden' : 'visible';
            if (cachee) return;
            poses.push({ x: o.x, y });
            el.style.transform = `translate(${o.x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`;
        });
    }

    // ----------------------------------------------------------------- Temps
    function reglerVitesse(v) {
        vitesse = v;
        UIExplorer.vitesse(v);
    }

    function maj(dt) {
        const dj = lecture ? vitesse * dt : 0;
        jours += dj;
        placer(jours);
        tourner(dj, dt);
        scene.updateMatrixWorld();
        majCamera(dt);
        ciel.position.copy(camera.position);
        camera.updateMatrixWorld();
        majEtiquettes(camera, !vol || vol.t > 0.75, focus);
        UIExplorer.tick(jours, focus ? astres[focus].ua : null);
    }

    function changerEchelle(reelle) {
        distanceMode = reelle ? 'real' : 'compressed';
        planetsData.forEach(p => {
            const o = astres[p.id];
            o.orbite.geometry.setFromPoints(orbitPoints(p, 320));
        });
        limitesLarges();
        placer(jours);
        if (focus) viser(focus); else vueLarge();
    }

    return {
        scene, camera, astres, ciel: () => ciel, init, maj, placer, tourner, viser, vueLarge, ouverture,
        majEtiquettes, appliquerDecalage, changerEchelle, reglerVitesse, adoucir, reduit,
        entrer() { controls.enabled = !vol; controls.autoRotate = !focus && !vol && !reduit; },
        quitter() { controls.enabled = false; majEtiquettes(camera, false); Rendu.canvas.style.cursor = ''; },
        get focus() { return focus; },
        get jours() { return jours; }, set jours(j) { jours = j; },
        get lecture() { return lecture; }, set lecture(l) { lecture = l; },
        set noms(n) { montrerNoms = n; },
        set orbites(n) { lignes.visible = n; },
        get orbites() { return lignes.visible; }
    };
})();

// ============================================================================
// INTERFACE DE L'EXPLORATEUR : dock des astres, fiche, temps
// ============================================================================
const UIExplorer = (() => {
    const $ = id => document.getElementById(id);
    const ORDRE = ['soleil', 'mercure', 'venus', 'terre', 'lune', 'mars', 'jupiter', 'saturne', 'uranus', 'neptune'];
    let derniereDate = '', derniereDistance = 0;

    const texture = id => id === 'soleil' ? 'textures/2k_sun.jpg' : id === 'lune' ? 'textures/2k_moon.jpg' : astre(id).texture;

    // Curseur logarithmique : de 0,01 à 3 650 jours par seconde
    const versVitesse = c => Math.pow(10, -2 + c / 100 * 5.562);
    const versCurseur = v => (Math.log10(v) + 2) / 5.562 * 100;

    function texteVitesse(v) {
        const n = (x, d) => x.toLocaleString('fr-FR', { maximumFractionDigits: d });
        if (v < 1) return n(v * 24, v * 24 < 10 ? 1 : 0) + ' h par seconde';
        if (v < 60) return n(v, v < 10 ? 1 : 0) + ' j par seconde';
        if (v < 365) return n(v / 30.44, 1) + ' mois par seconde';
        return n(v / 365.25, 1) + ' an' + (v / 365.25 >= 2 ? 's' : '') + ' par seconde';
    }

    function init() {
        const dock = $('dock');
        ORDRE.forEach(id => {
            const p = astre(id);
            const taille = id === 'soleil' ? 46 : id === 'lune' ? 12 : Math.round(9 + 9.5 * Math.sqrt(p.diameter / EARTH_DIAMETER));
            const b = document.createElement('button');
            b.className = 'dock-astre';
            b.dataset.id = id;
            b.style.setProperty('--astre', COULEURS[id]);
            b.innerHTML = `<span class="disque ${id}" style="--t:${taille}px;background-image:url(${texture(id)})"></span><span class="dock-nom">${p.name}</span>`;
            b.addEventListener('click', () => Explorer.focus === id ? Explorer.vueLarge() : Explorer.viser(id));
            dock.appendChild(b);
        });

        $('fiche-fermer').addEventListener('click', () => Explorer.vueLarge());
        $('temps-lecture').addEventListener('click', basculerLecture);
        $('temps-vitesse').addEventListener('input', e => Explorer.reglerVitesse(versVitesse(Number(e.target.value))));
        $('temps-aujourdhui').addEventListener('click', () => { Explorer.jours = (Date.now() - J2000_MS) / MS_PER_DAY; });
        $('opt-noms').addEventListener('change', e => { Explorer.noms = e.target.checked; });
        $('opt-orbites').addEventListener('change', e => { Explorer.orbites = e.target.checked; });
        $('opt-echelle').addEventListener('change', e => Explorer.changerEchelle(e.target.checked));

        window.addEventListener('keydown', e => {
            if (App.vue !== 'explorer' || /INPUT|SELECT/.test(e.target.tagName)) return;
            if (e.key === 'Escape' && Explorer.focus) Explorer.vueLarge();
            if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                const i = ORDRE.indexOf(Explorer.focus);
                const s = e.key === 'ArrowRight' ? 1 : -1;
                Explorer.viser(ORDRE[(i + s + ORDRE.length) % ORDRE.length] || ORDRE[0]);
            }
            if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); basculerLecture(); }
        });
    }

    function basculerLecture() {
        Explorer.lecture = !Explorer.lecture;
        const b = $('temps-lecture');
        b.classList.toggle('en-pause', !Explorer.lecture);
        b.setAttribute('aria-label', Explorer.lecture ? 'Mettre le temps en pause' : 'Relancer le temps');
    }

    function fiche(p) {
        const f = $('fiche');
        document.querySelectorAll('.dock-astre').forEach(b => {
            const actif = !!p && b.dataset.id === p.id;
            b.classList.toggle('actif', actif);
            b.setAttribute('aria-pressed', actif);
        });
        document.body.classList.toggle('focus-astre', !!p);
        if (!p) { f.classList.remove('visible'); f.inert = true; return; }
        f.inert = false;
        f.style.setProperty('--astre', COULEURS[p.id]);
        const nom = $('fiche-nom');
        nom.textContent = p.name;
        nom.style.fontStretch = '50%';
        f.classList.remove('visible');
        void f.offsetWidth;
        f.classList.add('visible');
        requestAnimationFrame(() => { nom.style.fontStretch = largeurNom(p.diameter) + '%'; });
        $('fiche-type').textContent = p.type;
        $('fiche-desc').textContent = p.desc;
        const lignes = [
            ['Diamètre', (p.id === 'soleil' ? 'environ ' : '') + p.diameter.toLocaleString('fr-FR') + ' km'],
            ['Distance au Soleil', p.distanceOverride || '…', 'fiche-distance'],
            ['Année', p.periodOverride || periodText(p)],
            ['Rotation', p.rotationOverride || rotationText(p.rotationDays)],
            ['Inclinaison', p.tilt.toLocaleString('fr-FR') + '°'],
            ['Température', p.temp],
            ['Lunes', p.moons]
        ].filter(l => l[1] !== '—');
        if (p.id === 'lune') lignes[1][0] = 'Distance';
        $('fiche-donnees').innerHTML = lignes.map(l => `<div><dt>${l[0]}</dt><dd${l[2] ? ` id="${l[2]}"` : ''}>${l[1]}</dd></div>`).join('');
        derniereDistance = 0;
    }

    function vitesse(v) {
        $('temps-vitesse').value = versCurseur(v);
        $('temps-valeur').textContent = texteVitesse(v);
    }

    function tick(jours, ua) {
        const txt = new Date(J2000_MS + jours * MS_PER_DAY).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
        if (txt !== derniereDate) { $('temps-date').textContent = txt; derniereDate = txt; }
        const el = document.getElementById('fiche-distance');
        if (ua && el && Math.abs(ua - derniereDistance) > 1e-4) {
            derniereDistance = ua;
            const min = ua * AU_MILLION_KM * 1e6 / 299792.458 / 60;
            el.textContent = (ua * AU_MILLION_KM).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' M km, soit ' +
                (min < 90 ? Math.round(min) + ' min' : (min / 60).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' h') + ' de lumière';
        }
    }

    return { init, fiche, vitesse, tick, basculerLecture };
})();
