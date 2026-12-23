// ============================================================================
// MOTEUR DU JEU : règles pures, sans affichage ni son. La vue lit l'état et vide
// la liste d'événements. Unités : rayon de la Terre = 4, plan de jeu z = 0.
// ============================================================================
const MoteurJeu = (() => {
    const TERRE = 4, ORBITE = 6.6, APPARITION = 21, TAU = Math.PI * 2;
    const TYPES = {
        roche:   { r: 0.95, vie: 3,  vitesse: 1.9, degats: 10, points: 100, cout: 2 },
        petit:   { r: 0.5,  vie: 1,  vitesse: 2.7, degats: 4,  points: 50,  cout: 1 },
        debris:  { r: 0.5,  vie: 1,  vitesse: 2.4, degats: 3,  points: 80,  cout: 1 },
        fer:     { r: 0.8,  vie: 7,  vitesse: 1.5, degats: 14, points: 250, cout: 4 },
        comete:  { r: 0.55, vie: 2,  vitesse: 5.2, degats: 8,  points: 200, cout: 3 },
        colosse: { r: 2.3,  vie: 90, vitesse: 0.62, degats: 45, points: 3000, cout: 0 }
    };
    const BONUS = {
        triple:   { nom: 'Tir triple', duree: 11 },
        rapide:   { nom: 'Tir rapide', duree: 11 },
        soin:     { nom: 'Terre réparée' },
        bouclier: { nom: 'Bouclier' }
    };
    const ecartAngle = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

    // Générateur pseudo-aléatoire à graine : une partie de test est reproductible
    function alea(graine) {
        let s = graine >>> 0;
        return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }

    class Partie {
        constructor(graine) {
            this.hasard = alea(graine === undefined ? Math.floor(Math.random() * 4294967296) : graine);
            this.temps = 0;
            this.points = 0; this.serie = 0; this.meilleureSerie = 0; this.derniereTouche = -10;
            this.terre = 100; this.vague = 0; this.detruits = 0;
            this.station = { angle: Math.PI / 2, vitesse: 0, bloquee: 0, bouclier: false, attente: 0 };
            this.effets = { triple: 0, rapide: 0 };
            this.charge = 0; this.onde = null;
            this.ennemis = []; this.tirs = []; this.bonus = [];
            this.file = []; this.pause = 1.2; this.finie = false; this.id = 0;
            this.evenements = [];
        }
        dire(type, donnees) { this.evenements.push(Object.assign({ type }, donnees)); }
        get multi() { return Math.min(8, 1 + Math.floor(this.serie / 5)); }
        get boss() { return this.ennemis.find(e => e.genre === 'colosse'); }

        lancerVague() {
            const n = ++this.vague, boss = n % 5 === 0;
            let budget = 6 + n * 2.6, t = 0;
            const rythme = Math.max(0.42, 1.5 - n * 0.075);
            this.file = [];
            if (boss) { this.file.push({ t: 0.4, genre: 'colosse' }); budget *= 0.55; t = 4; }
            const choix = [['petit', 3], ['roche', 4]];
            if (n >= 2) choix.push(['debris', 3]);
            if (n >= 3) choix.push(['comete', 1.6]);
            if (n >= 4) choix.push(['fer', 1.5]);
            const total = choix.reduce((s, c) => s + c[1], 0);
            while (budget > 0) {
                let q = this.hasard() * total, genre = 'petit';
                for (const c of choix) { if ((q -= c[1]) <= 0) { genre = c[0]; break; } }
                this.file.push({ t, genre });
                budget -= TYPES[genre].cout;
                t += rythme * (0.55 + this.hasard() * 0.9);
            }
            this.dureeVague = 0;
            this.dire('vague', { n, boss });
        }

        creer(genre, o) {
            const T = TYPES[genre], h = this.hasard, n = Math.max(1, this.vague);
            const a = o && o.a !== undefined ? o.a : h() * TAU;
            const allure = T.vitesse * (1 + Math.min(0.6, (n - 1) * 0.035)) * (0.88 + h() * 0.24);
            const e = {
                id: ++this.id, genre, r: T.r * (genre === 'roche' ? 0.88 + h() * 0.3 : 1), vie: genre === 'colosse' ? T.vie + (n / 5 - 1) * 45 : T.vie,
                degats: T.degats, touche: 0, rot: h() * TAU, axe: [h() - 0.5, h() - 0.5, h() - 0.5], tourne: (h() - 0.5) * 2.4, variante: Math.floor(h() * 4), tir: 3
            };
            e.vieMax = e.vie;
            if (o && o.x !== undefined) Object.assign(e, { x: o.x, y: o.y, vx: o.vx, vy: o.vy });
            else {
                e.x = Math.cos(a) * APPARITION; e.y = Math.sin(a) * APPARITION;
                // La visée passe à côté du centre ; les débris arrivent presque en tangente et spiralent
                const biais = genre === 'debris' ? (h() < 0.5 ? -1 : 1) * (0.5 + h() * 0.2) : genre === 'colosse' ? 0 : (h() - 0.5) * 0.3;
                const cap = a + Math.PI + biais;
                e.vx = Math.cos(cap) * allure; e.vy = Math.sin(cap) * allure;
            }
            e.allure = allure;
            this.ennemis.push(e);
            return e;
        }

        blesser(e, force, source) {
            if (e.mort) return;
            e.vie -= force; e.touche = 0.12;
            if (e.vie > 0) { this.dire('touche', { x: e.x, y: e.y, genre: e.genre }); return; }
            e.mort = true;
            const T = TYPES[e.genre];
            this.serie = Math.floor(this.serie) + 1; this.meilleureSerie = Math.max(this.meilleureSerie, this.serie); this.derniereTouche = this.temps;
            const gain = T.points * this.multi;
            this.points += gain; this.detruits++;
            if (source !== 'onde') this.charge = Math.min(1, this.charge + T.points / 2600);
            this.dire('detruit', { x: e.x, y: e.y, vx: e.vx, vy: e.vy, r: e.r, genre: e.genre, gain });
            const h = this.hasard;
            if (e.genre === 'roche') {
                const cap = Math.atan2(e.vy, e.vx), v = Math.hypot(e.vx, e.vy) * 1.12;
                [-0.42, 0.42].forEach(d => this.creer('petit', { x: e.x + Math.cos(cap + Math.PI / 2) * d, y: e.y + Math.sin(cap + Math.PI / 2) * d, vx: Math.cos(cap + d * 1.1) * v, vy: Math.sin(cap + d * 1.1) * v }));
            }
            if (e.genre === 'colosse') { this.lacher(e, 'soin'); this.lacher(e, 'triple', 0.5); this.lacher(e, 'bouclier', -0.5); }
            else if (h() < (e.genre === 'fer' || e.genre === 'comete' ? 0.22 : 0.075)) {
                const poids = this.terre < 45 ? ['soin', 'soin', 'triple', 'rapide', 'bouclier'] : ['triple', 'triple', 'rapide', 'rapide', 'soin', 'bouclier'];
                this.lacher(e, poids[Math.floor(h() * poids.length)]);
            }
        }
        lacher(e, genre, decale) {
            const a = Math.atan2(e.y, e.x) + (decale || 0);
            this.bonus.push({ id: ++this.id, genre, a, r: Math.max(ORBITE, Math.hypot(e.x, e.y)), reste: 10 });
        }
        frapperTerre(e) {
            e.mort = true;
            const avant = this.terre;
            this.terre = Math.max(0, this.terre - e.degats);
            this.serie = 0;
            this.dire('impact', { x: e.x, y: e.y, r: e.r, genre: e.genre, degats: avant - this.terre });
            if (this.terre <= 0 && !this.finie) { this.finie = true; this.dire('fin', {}); }
        }
        declencherOnde() {
            if (this.charge < 1 || this.onde || this.finie) return false;
            this.charge = 0;
            this.onde = { r: TERRE, touches: new Set() };
            this.dire('onde', {});
            return true;
        }

        // entree : { angle: cible en radians ou null, sens: -1..1, tir, onde }
        maj(dt, entree) {
            if (this.finie) return;
            this.temps += dt;
            const S = this.station, h = this.hasard;
            if (entree.onde) this.declencherOnde();

            // --- Station
            S.bloquee = Math.max(0, S.bloquee - dt);
            const max = S.bloquee > 0 ? 1.2 : 6.2;
            let voulu = (entree.sens || 0) * 3.6;
            if (!entree.sens && entree.angle !== null && entree.angle !== undefined) voulu = ecartAngle(entree.angle, S.angle) * 13;
            voulu = Math.max(-max, Math.min(max, voulu));
            S.vitesse += (voulu - S.vitesse) * Math.min(1, dt * 16);
            S.angle = (S.angle + S.vitesse * dt + TAU) % TAU;
            S.x = Math.cos(S.angle) * ORBITE; S.y = Math.sin(S.angle) * ORBITE;
            S.attente -= dt;
            if (entree.tir && S.attente <= 0 && S.bloquee <= 0) {
                S.attente = this.effets.rapide > 0 ? 0.085 : 0.165;
                (this.effets.triple > 0 ? [-0.17, 0, 0.17] : [0]).forEach(d => {
                    const a = S.angle + d;
                    this.tirs.push({ x: S.x + Math.cos(S.angle) * 0.9, y: S.y + Math.sin(S.angle) * 0.9, vx: Math.cos(a) * 24, vy: Math.sin(a) * 24, reste: 0.95 });
                });
                this.dire('tir', {});
            }
            for (const k in this.effets) this.effets[k] = Math.max(0, this.effets[k] - dt);
            if (this.serie && this.temps - this.derniereTouche > 3.2) this.serie = Math.max(0, this.serie - dt * 6);

            // --- Vagues
            if (this.file.length) {
                this.dureeVague += dt;
                while (this.file.length && this.file[0].t <= this.dureeVague) this.creer(this.file.shift().genre);
            } else if (!this.ennemis.length) {
                if (this.vague > 0 && this.pause <= 0) {
                    const prime = Math.round(this.terre) * 5 * this.vague;
                    this.points += prime; this.pause = 2.6;
                    this.dire('repoussee', { n: this.vague, prime });
                }
                this.pause -= dt;
                if (this.pause <= 0) { this.lancerVague(); this.pause = 0; }
            }

            // --- Projectiles
            for (const t of this.tirs) {
                t.x += t.vx * dt; t.y += t.vy * dt; t.reste -= dt;
                for (const e of this.ennemis) {
                    if (e.mort || t.reste <= 0) continue;
                    // Distance minimale sur le trajet de l'image, pour ne rien traverser
                    const px = t.x - t.vx * dt * 0.5 - e.x, py = t.y - t.vy * dt * 0.5 - e.y;
                    const u = Math.max(-0.5, Math.min(0.5, -(px * t.vx + py * t.vy) / (t.vx * t.vx + t.vy * t.vy) / dt));
                    const qx = px + t.vx * dt * u, qy = py + t.vy * dt * u, d = e.r + 0.24;
                    if (qx * qx + qy * qy < d * d) { t.reste = 0; this.blesser(e, 1, 'tir'); }
                }
            }
            this.tirs = this.tirs.filter(t => t.reste > 0);

            // --- Onde de choc
            if (this.onde) {
                this.onde.r += dt * 23;
                for (const e of this.ennemis) {
                    if (e.mort || this.onde.touches.has(e.id)) continue;
                    if (Math.hypot(e.x, e.y) < this.onde.r) {
                        this.onde.touches.add(e.id);
                        const d = Math.hypot(e.x, e.y) || 1;
                        if (e.genre !== 'colosse') { e.vx += e.x / d * 3; e.vy += e.y / d * 3; }
                        this.blesser(e, e.genre === 'colosse' ? 15 : 6, 'onde');
                    }
                }
                if (this.onde.r > APPARITION) this.onde = null;
            }

            // --- Ennemis : attraction de la Terre, dérive, collisions
            for (const e of this.ennemis) {
                if (e.mort) continue;
                const d = Math.hypot(e.x, e.y), ux = e.x / d, uy = e.y / d, g = e.genre === 'colosse' ? 0 : Math.min(1.1, 26 / (d * d));
                e.vx -= ux * g * dt; e.vy -= uy * g * dt;
                // Aucun objet ne s'échappe : la vitesse vers la Terre garde un minimum
                const vr = e.vx * ux + e.vy * uy, mini = -e.allure * (e.genre === 'debris' ? 0.42 : 0.62);
                if (vr > mini) { const c = Math.min(1, dt * 1.6) * (mini - vr); e.vx += ux * c; e.vy += uy * c; }
                e.x += e.vx * dt; e.y += e.vy * dt;
                e.rot += e.tourne * dt; e.touche = Math.max(0, e.touche - dt);
                const dd = Math.hypot(e.x, e.y);
                if (e.genre === 'colosse' && dd < 15.5) {
                    e.tir -= dt;
                    if (e.tir <= 0) {
                        e.tir = Math.max(1.5, 3 - this.vague * 0.06);
                        const cap = Math.atan2(-e.y, -e.x) + (h() - 0.5) * 1.7;
                        this.creer('petit', { x: e.x + Math.cos(cap) * e.r, y: e.y + Math.sin(cap) * e.r, vx: Math.cos(cap) * 3, vy: Math.sin(cap) * 3 });
                    }
                }
                if (dd < TERRE + e.r * 0.35) { this.frapperTerre(e); continue; }
                if (S.bloquee <= 0 && Math.hypot(e.x - S.x, e.y - S.y) < e.r + 0.55 && e.genre !== 'colosse') {
                    if (S.bouclier) { S.bouclier = false; this.dire('bouclier', { x: S.x, y: S.y }); this.blesser(e, 99, 'choc'); }
                    else { S.bloquee = 1.5; this.serie = 0; this.dire('choc', { x: S.x, y: S.y }); this.blesser(e, 2, 'choc'); }
                }
            }
            this.ennemis = this.ennemis.filter(e => !e.mort);

            // --- Bonus : ils descendent sur l'orbite et y restent quelques secondes
            for (const b of this.bonus) {
                b.r += (ORBITE - b.r) * Math.min(1, dt * 1.5);
                b.reste -= dt;
                b.x = Math.cos(b.a) * b.r; b.y = Math.sin(b.a) * b.r;
                if (Math.hypot(b.x - S.x, b.y - S.y) < 1.25) {
                    b.reste = 0;
                    if (b.genre === 'soin') this.terre = Math.min(100, this.terre + 18);
                    else if (b.genre === 'bouclier') S.bouclier = true;
                    else this.effets[b.genre] = BONUS[b.genre].duree;
                    this.dire('bonus', { x: b.x, y: b.y, genre: b.genre, nom: BONUS[b.genre].nom });
                }
            }
            this.bonus = this.bonus.filter(b => b.reste > 0);
        }
    }

    // Joueur automatique, pour vérifier l'équilibre : vise la menace la plus proche
    function robot(p, adresse) {
        let cible = null, note = Infinity;
        for (const e of p.ennemis) {
            const d = Math.hypot(e.x, e.y), a = Math.atan2(e.y, e.x);
            const n = d / Math.max(0.6, Math.hypot(e.vx, e.vy)) + Math.abs(ecartAngle(a, p.station.angle)) * 0.6;
            if (d > ORBITE + 0.3 && n < note) { note = n; cible = e; }
        }
        if (!cible) { const b = p.bonus[0]; return { angle: b ? b.a : null, sens: 0, tir: false, onde: false }; }
        const t = Math.max(0, Math.hypot(cible.x, cible.y) - ORBITE) / 24;
        const a = Math.atan2(cible.y + cible.vy * t, cible.x + cible.vx * t) + (p.hasard() - 0.5) * (1 - adresse) * 0.7;
        return { angle: a, sens: 0, tir: Math.abs(ecartAngle(a, p.station.angle)) < 0.3, onde: p.ennemis.filter(e => Math.hypot(e.x, e.y) < 11).length > 3 };
    }

    return { Partie, TYPES, BONUS, TERRE, ORBITE, APPARITION, robot, ecartAngle };
})();
