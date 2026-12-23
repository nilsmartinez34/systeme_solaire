// ============================================================================
// APPLICATION : démarrage, navigation entre les rubriques, boucle d'animation
// ============================================================================
const App = {
    vue: 'explorer',
    modules: {},

    aller(vue, sansHistorique) {
        if (!this.modules[vue]) vue = 'explorer';
        if (vue !== this.vue) {
            const avant = this.modules[this.vue];
            if (avant.quitter) avant.quitter();
        }
        this.vue = vue;
        document.body.dataset.vue = vue;
        ['explorer', 'missions', 'apprendre', 'jeu'].forEach(v => {
            document.getElementById('vue-' + v).hidden = v !== vue;
        });
        document.querySelectorAll('.nav button').forEach(b => {
            if (b.dataset.vue === vue) b.setAttribute('aria-current', 'page');
            else b.removeAttribute('aria-current');
        });
        this.placerPlanete();
        document.getElementById('fondu').style.opacity = 0;
        Son.moteur(0);
        if (this.modules[vue].entrer) this.modules[vue].entrer();
        if (!sansHistorique) history.replaceState(null, '', vue === 'explorer' ? location.pathname + location.search : '#' + vue);
    },

    placerPlanete() {
        const b = document.querySelector('.nav button[aria-current]');
        document.querySelector('.nav-planete').style.transform = `translateX(${b.offsetLeft + b.offsetWidth / 2 - 4.5}px)`;
    },

    demarrer() {
        const canvas = document.getElementById('scene');
        try {
            Rendu.init(canvas);
        } catch (e) {
            this.erreur("L'affichage 3D (WebGL) n'est pas disponible dans ce navigateur. Activez l'accélération matérielle ou essayez un autre navigateur.");
            return;
        }
        UIExplorer.init();
        Explorer.init(canvas);
        Explorer.reglerVitesse(3);
        Missions.init(canvas);
        Apprendre.init();
        Jeu.init(canvas);

        this.modules = {
            explorer: Explorer, missions: Missions, jeu: Jeu,
            // La page Apprendre garde le système solaire en mouvement derrière le texte
            apprendre: { entrer() { Explorer.majEtiquettes(Explorer.camera, false); }, maj(dt) { Explorer.maj(dt); Explorer.majEtiquettes(Explorer.camera, false); }, scene: Explorer.scene, camera: Explorer.camera }
        };

        document.querySelectorAll('.nav button').forEach(b => b.addEventListener('click', () => {
            Son.reveiller();
            if (b.dataset.vue === this.vue && this.modules[this.vue].retour) this.modules[this.vue].retour();
            this.aller(b.dataset.vue);
        }));
        const son = document.getElementById('son');
        const majSon = () => {
            son.setAttribute('aria-pressed', Son.actif);
            son.setAttribute('aria-label', Son.actif ? 'Couper le son' : 'Activer le son');
        };
        son.addEventListener('click', () => { Son.reveiller(); Son.basculer(); majSon(); });
        majSon();

        window.addEventListener('resize', () => { Rendu.ajuster(); this.placerPlanete(); });
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => this.placerPlanete());

        this.charger();
    },

    erreur(message) {
        document.getElementById('chargement').classList.add('erreur');
        document.getElementById('chargement-texte').textContent = message;
    },

    charger() {
        const texte = document.getElementById('chargement-texte');
        let pret = false, echecs = 0;
        const lancer = () => {
            if (pret) return;
            pret = true;
            const rubrique = location.hash.slice(1);
            this.aller(rubrique || 'explorer', true);
            if (echecs) console.warn(echecs + ' texture(s) introuvable(s)');
            let avant = performance.now();
            const boucle = maintenant => {
                requestAnimationFrame(boucle);
                const reel = Math.max(0, (maintenant - avant) / 1000), dt = Math.min(reel, 0.1);
                avant = maintenant;
                this.image(dt);
                if (this.modules[this.vue].scene) Rendu.mesurer(reel);
            };
            this.image(0.016); // compile les shaders derrière l'écran de chargement
            document.getElementById('chargement').classList.add('fini');
            if (this.vue === 'explorer') {
                Explorer.ouverture();
                if (!Explorer.reduit) document.getElementById('titre-ouverture').classList.add('joue');
            }
            requestAnimationFrame(t => { avant = t; boucle(t); });
        };
        Rendu.manager.onProgress = (url, fait, total) => { texte.textContent = `Chargement des planètes, ${Math.round(fait / total * 100)} %`; };
        Rendu.manager.onError = () => { echecs++; };
        Rendu.manager.onLoad = lancer;
        setTimeout(lancer, 15000);
    },

    image(dt) {
        Rendu.horloge.value = (Rendu.horloge.value + dt) % 3600;
        const m = this.modules[this.vue];
        m.maj(dt);
        if (m.scene) Rendu.dessiner(m.scene, m.camera, m.options);
    }
};

if (window.THREE && THREE.OrbitControls) App.demarrer();
