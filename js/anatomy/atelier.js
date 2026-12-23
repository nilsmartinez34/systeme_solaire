// ============================================================================
// ATELIER : assemble une figure isométrique pièce par pièce avec le kit anatomy.
// Chaque élément garde sa vraie forme, ce qui permet de contrôler l'ordre de dessin.
// Unités du monde : x et y au sol, z vers le haut.
// ============================================================================
const Atelier = (() => {
    const G = Tour, k = Iso;
    const LARGEUR = 1000, HAUTEUR = 680;
    const SOCLE = { x: -200, y: -86, w: 400, d: 172, r: 10 };
    const P = k.fitProjection([...k.boxCorners(SOCLE, -22, 0), [-140, -14, 232]], LARGEUR, HAUTEUR, { pad: 26, azimuth: 57, elevation: 29 });
    const V = G.viewOf(P);
    const PHI = 57 * Math.PI / 180;          // angle au sol qui fait face au lecteur

    const at = p => k.iso(p, P);
    const ln = (d, tone, o) => d ? k.lineSvg(d, Object.assign({ tone: tone || 'lo' }, o)) : '';
    const pts = (liste, size, tone) => k.dotsSvg(liste.map(at), { size: size || 0.5, tone: tone || 'mid' });
    const seg = (a, b) => k.segment(a, b, P);

    // Repères d'axe vertical, x et y
    const FZ = (x, y, z) => G.frameOf([x, y, z], [0, 0, 1], [1, 0, 0], [0, 1, 0]);
    const FX = (x, y, z) => G.frameOf([x, y, z], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
    const FY = (x, y, z) => G.frameOf([x, y, z], [0, 1, 0], [0, 0, 1], [1, 0, 0]);

    function chantier() {
        const items = [];
        const poser = o => { items.push(Object.assign({ piece: 'socle', biais: 0, formes: () => [] }, o)); };
        const style = o => ({ tone: o.ton || 'mid', crease: o.arete || (o.ton === 'hi' ? 'lo' : 'faint'), lit: !!o.lit, inner: o.dedans || '' });
        const b = {
            items, poser,
            dalle(nom, plan, z, h, o = {}) {
                poser({
                    nom, piece: o.piece, biais: o.biais, rang: o.rang, at: [plan.x + plan.w / 2, plan.y + plan.d / 2, z + h / 2],
                    svg: k.solidSvg(k.slabOf(plan, z, h, P, o.pas || 4, o.bord || 0), style(o)) + (o.dessus || ''),
                    formes: A => [A.slab(plan, z, h, { name: nom }, o.pas || 4)]
                });
            },
            polygone(nom, contour, z, h, o = {}) {
                const c = contour.reduce((s, p) => [s[0] + p[0] / contour.length, s[1] + p[1] / contour.length], [0, 0]);
                poser({
                    nom, piece: o.piece, biais: o.biais, rang: o.rang, at: [c[0], c[1], z + h / 2],
                    svg: k.solidSvg(k.extrude(contour, z, h, P, { bevel: o.bord || 0 }), style(o)) + (o.dessus || ''),
                    formes: A => [A.extruded(contour, z, h, { name: nom })]
                });
            },
            rond(nom, x, y, r, z, h, o = {}) {
                poser({
                    nom, piece: o.piece, biais: o.biais, rang: o.rang, at: [x, y, z + h / 2],
                    svg: k.solidSvg(k.cylinder(x, y, r, z, h, P, o.pas || Math.max(18, Math.min(96, Math.round(r * 5))), o.bord || 0), style(o)) + (o.dessus || ''),
                    formes: A => [A.cylinder(x, y, r, z, h, { name: nom })]
                });
            },
            tourne(nom, F, profil, o = {}) {
                const s0 = profil[0][0], s1 = profil[profil.length - 1][0];
                poser({
                    nom, piece: o.piece, biais: o.biais, rang: o.rang, at: G.pointOf(F, (s0 + s1) / 2, 0, 0),
                    svg: k.solidSvg(G.solidOf(profil, F, P, o.tour || {}), style(o)) + (o.dessus || ''),
                    formes: A => [A.solid(F, profil, { name: nom })]
                });
            },
            boule(nom, c, r, o = {}) {
                poser({
                    nom, piece: o.piece, biais: o.biais, rang: o.rang, at: c, svg: k.solidSvg(G.sphereOf(c, r, P), style(o)) + (o.dessus || ''),
                    formes: A => [A.ball(c, r, { name: nom })]
                });
            },
            barre(nom, a, c, r, o = {}) {
                const d = G.sub3(c, a), l = G.len3(d), F = G.frameAlong(a, G.unit3(d));
                poser({
                    nom, piece: o.piece, biais: o.biais, rang: o.rang, at: G.lerp3(a, c, 0.5),
                    svg: k.solidSvg(G.disc(0, l, r, F, P), style(Object.assign({ arete: 'none' }, o))) + (o.dessus || ''),
                    formes: A => [A.disc(F, 0, l, r, { name: nom })]
                });
            },
            tuyau(nom, points, r, o = {}) {
                const route = o.coude ? G.fillet(points, o.coude) : points;
                Tube.tubePieces(route, r, P, { maxLength: o.maille || 16 }).forEach((m, i) => poser({
                    nom: `${nom}.${i}`, route: nom, chunk: i, piece: o.piece, biais: o.biais, at: m.mid, svg: Tube.tubeSvg(m, { tone: o.ton || 'mid' }),
                    formes: A => [A.tube(m.points, r, { name: `${nom}.${i}` })]
                }));
            },
            // Élément redessiné selon l'état : fn(etat) renvoie du SVG
            vivant(nom, c, fn, o = {}) {
                poser({ nom, piece: o.piece, biais: o.biais, rang: o.rang, at: c, svg: '', vivant: fn, formes: o.formes });
            }
        };
        return b;
    }

    // --------------------------------------------------- Tracés sur les surfaces
    // Zone peinte sur un corps rond vertical, limitée à ce que l'on voit
    function peinture(F, s0, s1, r, a0, a1, classe) {
        const de = Math.max(a0, PHI - Math.PI / 2), vers = Math.min(a1, PHI + Math.PI / 2);
        if (vers - de < 0.02) return '';
        const n = Math.max(3, Math.ceil((vers - de) / 0.12)), bas = [], haut = [];
        for (let i = 0; i <= n; i++) {
            const a = de + (vers - de) * i / n;
            bas.push(at(G.pointOf(F, s0, r, a)));
            haut.push(at(G.pointOf(F, s1, r, a)));
        }
        return `<path class="${classe || 'encre'}" d="${k.pathOf([...bas, ...haut.reverse()], true)}"/>`;
    }
    const tourPeinte = (F, s0, s1, r, classe) => peinture(F, s0, s1, r, -10, 10, classe);
    const arcs = (F, liste, r, tone) => ln(liste.map(s => G.arcOf(F, s, r, P)).join(''), tone || 'faint');
    const cannelures = (F, s0, s1, r, n) => k.fadedSvg(G.ribsOf(F, s0, s1, r, n, P, { fade: [0.08, 0.5], seams: true }), { tone: 'lo' });

    // Quadrillage d'un panneau, bord à bord. o : coin, du et dv : côtés
    function grille(o, du, dv, nu, nv, tone) {
        let d = '';
        for (let i = 1; i < nu; i++) { const a = G.add3(o, G.mul3(du, i / nu)); d += seg(a, G.add3(a, dv)); }
        for (let j = 1; j < nv; j++) { const a = G.add3(o, G.mul3(dv, j / nv)); d += seg(a, G.add3(a, du)); }
        return ln(d, tone || 'faint');
    }
    const face = (points, classe) => `<path class="${classe}" d="${k.pathOf(points.map(at), true)}"/>`;

    // -------------------------------------------------------- Pièces communes
    function socle(b, plaque) {
        const S = SOCLE;
        b.poser({ nom: 'halo', at: [0, 0, -40], rang: -9, svg: `<path class="iso-halo" d="${k.haloOf(S, -22, 10, P)}"/>` });
        const pieds = [...k.corners(S, 26), [0, S.y + 26], [0, S.y + S.d - 26]];
        pieds.sort((p, q) => k.depthOf([p[0], p[1], 0], P) - k.depthOf([q[0], q[1], 0], P)).forEach(([x, y], i) => {
            b.poser({
                nom: 'pied' + i, at: [x, y, -19], rang: -8,
                svg: k.solidSvg(k.cylinder(x, y, 10, -22, 2, P, 36), { tone: 'lo' }) + k.solidSvg(k.cylinder(x, y, 7.5, -20, 6, P, 32), { tone: 'mid' }) + ln(k.knurl(x, y, 7.5, -20, -14, 34, P), 'lo')
            });
        });
        const vis = [...k.corners(S, 11), [-88, S.y + 11], [74, S.y + 11]];
        const regle = { x: -186, y: 70, w: 372, d: 9, r: 1 };
        const t = k.topTicks(regle.x + 6, regle.x + regle.w - 6, 6, 5, regle.y + 0.8, 0.8, [2.4, 4.6], P);
        const etiq = { x: -186, y: 34, w: 84, d: 25, r: 2.5 };
        const joint = k.sideSeam(S, -4, P, 8) + k.sideSeam(S, -10.5, P, 8);
        b.poser({
            nom: 'socle', at: [0, 0, -7], rang: -7,
            svg: k.solidSvg(k.slabOf(S, -14, 14, P, 8, 1.6), { tone: 'mid', inner: ln(joint, 'faint') }) +
                ln(k.planOutline(k.insetPlan(S, 5), 0, P), 'lo') +
                ln(vis.map(([x, y]) => k.ring(x, y, 2.6, 0, P, 18)).join(''), 'lo') + ln(vis.map(([x, y]) => k.lineOnTop([x - 1.8, y - 1.8], [x + 1.8, y + 1.8], 0, P)).join(''), 'mid') +
                k.solidSvg(k.slabOf(regle, 0, 0.8, P, 3), { tone: 'mid', crease: 'none' }) + ln(t.minor, 'lo') + ln(t.major, 'mid') +
                k.solidSvg(k.slabOf(etiq, 0, 1, P, 4), { tone: 'mid', crease: 'none' }) + ln(k.planOutline(k.insetPlan(etiq, 1.8), 1, P), 'lo') +
                pts([[etiq.x + 4.5, etiq.y + 4.5, 1], [etiq.x + etiq.w - 4.5, etiq.y + 4.5, 1], [etiq.x + 4.5, etiq.y + etiq.d - 4.5, 1], [etiq.x + etiq.w - 4.5, etiq.y + etiq.d - 4.5, 1]], 0.9, 'hi') +
                `<g class="gravure">${k.faceTextSvg(k.topMatrix([etiq.x + etiq.w / 2, etiq.y + 16], 1, P, 'x'), plaque, { size: 9.5, tone: 'hi', anchor: 'middle' })}</g>`,
            formes: A => [A.slab(S, -14, 14, { name: 'stand.socle' })]
        });
        // Curseur : il suit la mission le long de la règle
        b.poser({
            nom: 'curseur', piece: 'curseur', at: [regle.x + 6, 76, 4], biais: 3,
            svg: k.solidSvg(k.slabOf({ x: regle.x + 2, y: 68.5, w: 8, d: 12, r: 1.4 }, 0.8, 3.4, P, 3, 0.4), { tone: 'hi', lit: true }) +
                k.solidSvg(k.cylinder(regle.x + 6, 74.5, 2.7, 4.2, 4.4, P, 24), { tone: 'hi', lit: true }) + ln(k.knurl(regle.x + 6, 74.5, 2.7, 4.2, 8.6, 20, P), 'mid') +
                ln(k.lineOnTop([regle.x + 6, 71.8], [regle.x + 6, 77.2], 8.6, P), 'hi'),
            formes: A => [A.slab({ x: regle.x + 2, y: 68.5, w: 8, d: 12, r: 1.4 }, 0.8, 3.4), A.cylinder(regle.x + 6, 74.5, 2.7, 4.2, 4.4)]
        });
        // Molette de commande et son conduit vers le plateau
        b.rond('molette.pied', -78, 50, 11, 0, 2.4, { ton: 'mid', bord: 0.4, dessus: pts([0, 1, 2, 3, 4, 5].map(i => [-78 + 9.4 * Math.cos(i * 1.047), 50 + 9.4 * Math.sin(i * 1.047), 2.4]), 0.6) });
        b.rond('molette', -78, 50, 7.6, 2.4, 6, { ton: 'hi', bord: 0.6, biais: 0.1, dessus: ln(k.knurl(-78, 50, 7.6, 2.4, 8.4, 46, P), 'lo') + ln(k.ring(-78, 50, 5.6, 8.4, P, 40), 'lo') });
        b.vivant('molette.index', [-78, 50, 8.6], e => {
            const a = -2.4 + e.global * 4.8;
            return ln(k.lineOnTop([-78 + Math.cos(a) * 1.6, 50 + Math.sin(a) * 1.6], [-78 + Math.cos(a) * 5.6, 50 + Math.sin(a) * 5.6], 8.4, P), 'lit') + pts([[-78, 50, 8.4]], 1, 'hi');
        }, { biais: 0.6 });
        b.dalle('conduit', { x: -67.6, y: 46.5, w: 24, d: 4, r: 1.6 }, 0, 2, { ton: 'mid', dessus: pts([[-62, 48.5, 2], [-50, 48.5, 2]], 0.5) });
    }

    // Tour en treillis avec rail de guidage. face : 'x' ou 'y', le côté qui porte le rail
    function treillis(b, nom, x, y, cote, z0, z1, orientation) {
        const e = cote / 2, m = 1.4, n = Math.max(3, Math.round((z1 - z0) / 13)), pas = (z1 - z0) / n;
        const poteau = (px, py) => k.solidSvg(k.slabOf({ x: px, y: py, w: m, d: m, r: 0 }, z0, z1 - z0, P, 1), { tone: 'mid', crease: 'none' });
        const barreX = (py, z) => k.solidSvg(k.slabOf({ x: x - e + m, y: py, w: cote - 2 * m, d: m * 0.8, r: 0 }, z, 0.9, P, 1), { tone: 'mid', crease: 'none' });
        const barreY = (px, z) => k.solidSvg(k.slabOf({ x: px, y: y - e + m, w: m * 0.8, d: cote - 2 * m, r: 0 }, z, 0.9, P, 1), { tone: 'mid', crease: 'none' });
        const z = i => z0 + i * pas;
        let fond = '', avant = '', dF = '', dA = '';
        for (let i = 0; i < n; i++) {
            const inv = i % 2, h0 = z(i) + 0.5, h1 = z(i + 1) - 0.5, g = -e + m, h = e - m;
            dF += seg([x + (inv ? h : g), y - e + m, h0], [x + (inv ? g : h), y - e + m, h1]) + seg([x - e + m, y + (inv ? h : g), h0], [x - e + m, y + (inv ? g : h), h1]);
            dA += seg([x + (inv ? h : g), y + e, h0], [x + (inv ? g : h), y + e, h1]) + seg([x + e, y + (inv ? h : g), h0], [x + e, y + (inv ? g : h), h1]);
        }
        for (let i = 0; i <= n; i++) {
            const h = Math.min(z(i), z1 - 0.9);
            fond += barreX(y - e, h) + barreY(x - e, h);
            avant += barreX(y + e - m * 0.8, h) + barreY(x + e - m * 0.8, h);
        }
        const plat = { x: x - e - 1.5, y: y - e - 1.5, w: cote + 3, d: cote + 3, r: 1 };
        const rail = orientation === 'y' ? { x: x - 1.6, y: y + e, w: 3.2, d: 2.2, r: 0 } : { x: x + e, y: y - 1.6, w: 2.2, d: 3.2, r: 0 };
        b.dalle(nom + '.pied', { x: plat.x - 2, y: plat.y - 2, w: plat.w + 4, d: plat.d + 4, r: 2 }, z0 - 4, 4, {
            ton: 'mid', bord: 0.5, dessus: pts(k.corners({ x: plat.x - 2, y: plat.y - 2, w: plat.w + 4, d: plat.d + 4 }, 1.8).map(p => [p[0], p[1], z0]), 0.6)
        });
        b.poser({
            nom, at: [x, y, (z0 + z1) / 2],
            svg: poteau(x - e, y - e) + fond + ln(dF, 'lo') + poteau(x + e - m, y - e) + poteau(x - e, y + e - m) + avant + ln(dA, 'mid') + poteau(x + e - m, y + e - m),
            formes: A => [A.slab({ x: x - e, y: y - e, w: cote, d: cote, r: 0 }, z0, z1 - z0, { name: nom }, 1)]
        });
        const cran = [];
        for (let h = z0 + 5; h < z1 - 3; h += 5) cran.push(orientation === 'y' ? seg([rail.x, rail.y + rail.d, h], [rail.x + rail.w, rail.y + rail.d, h]) : seg([rail.x + rail.w, rail.y, h], [rail.x + rail.w, rail.y + rail.d, h]));
        b.dalle(nom + '.rail', rail, z0, z1 - z0, { ton: 'hi', pas: 1, arete: 'none', biais: 0.6, dessus: ln(cran.join(''), 'lo') });
        b.dalle(nom + '.toit', plat, z1, 1.8, { ton: 'mid', pas: 2, dessus: ln(k.planOutline(k.insetPlan(plat, 1.6), z1 + 1.8, P, 2), 'faint') + pts(k.corners(plat, 1.7).map(p => [p[0], p[1], z1 + 1.8]), 0.5) });
        return { rail, z1: z1 + 1.8 };
    }

    // Plateau de trajectoire gravé, au centre du socle
    const PLATEAU = { x: 2, y: -6, r: 62, z: 14 };
    function plateau(b, gravures) {
        const { x, y, r, z } = PLATEAU;
        b.rond('plateau.pied', x, y, 34, 0, 3, { rang: -4, ton: 'mid', bord: 0.5, dessus: pts(Array.from({ length: 12 }, (_, i) => [x + 31 * Math.cos(i * 0.5236), y + 31 * Math.sin(i * 0.5236), 3]), 0.6) });
        b.rond('plateau.fut', x, y, 24, 3, 4.5, { ton: 'mid', rang: -3.9, dessus: ln(k.sideArc(x, y, 24, 5.2, P, 40), 'faint') });
        const t = k.radialTicks(x, y, r - 1, 120, 10, z, [1.6, 3.6], P);
        b.poser({
            nom: 'plateau', at: [x, y, 10], rang: -3.8,
            svg: k.solidSvg(k.cylinder(x, y, r, 7.5, z - 7.5, P, 120, 0.9), { tone: 'mid', inner: '' }) + ln(k.knurl(x, y, r, 7.9, z - 2.2, 190, P), 'lo') + ln(k.sideArc(x, y, r, z - 2.2, P, 90), 'lo') +
                ln(t.minor, 'lo') + ln(t.major, 'mid') + ln(k.ring(x, y, r - 5, z, P, 120), 'lo') + gravures,
            formes: A => [A.cylinder(x, y, r, 7.5, z - 7.5, { name: 'plateau' })]
        });
    }
    const surPlateau = (p, h) => [PLATEAU.x + p[0], PLATEAU.y + p[1], PLATEAU.z + (h || 0)];

    // Trajectoire gravée + partie déjà parcourue + bille qui avance
    function trajectoire(b, points, o = {}) {
        const monde = points.map(p => surPlateau(p));
        const longueur = [0];
        for (let i = 1; i < monde.length; i++) longueur.push(longueur[i - 1] + G.len3(G.sub3(monde[i], monde[i - 1])));
        const lieu = v => {
            const f = Math.max(0, Math.min(1, v)) * (points.length - 1), i = Math.min(points.length - 2, Math.floor(f));
            return [points[i][0] + (points[i + 1][0] - points[i][0]) * (f - i), points[i][1] + (points[i + 1][1] - points[i][1]) * (f - i)];
        };
        b.vivant('trace', [PLATEAU.x, PLATEAU.y, PLATEAU.z], e => {
            if (e.trajet <= 0) return '';
            const n = Math.floor(Math.min(1, e.trajet) * (points.length - 1));
            return `<path class="trace" d="${k.pathOf([...monde.slice(0, n + 1), surPlateau(lieu(e.trajet))].map(at))}"/>`;
        }, { rang: -3.7 });
        const O = surPlateau([0, 0]);
        b.poser({
            nom: 'bille', piece: 'bille', at: [O[0], O[1], O[2] + 6],
            svg: k.solidSvg(k.cylinder(O[0], O[1], 1.9, O[2], 1, P, 20), { tone: 'hi', lit: true }) +
                k.solidSvg(k.cylinder(O[0], O[1], 0.55, O[2] + 1, 5.4, P, 12), { tone: 'hi', lit: true, crease: 'none' }) +
                `<g class="bille">${k.solidSvg(G.sphereOf([O[0], O[1], O[2] + 8.6], o.bille || 2.5, P), { tone: 'hi', lit: true })}</g>`,
            formes: A => [A.cylinder(O[0], O[1], 1.9, O[2], 1), A.ball([O[0], O[1], O[2] + 8.6], o.bille || 2.5)]
        });
        return { lieu, gravure: ln(k.pathOf(monde.map(at)), 'hi', { free: true }) };
    }
    const graver = (points, tone, ferme) => ln(k.pathOf(points.map(p => at(surPlateau(p))), !!ferme), tone || 'lo');
    const cercle = (r, n, cx, cy) => Array.from({ length: n || 90 }, (_, i) => [(cx || 0) + r * Math.cos(i / (n || 90) * 2 * Math.PI), (cy || 0) + r * Math.sin(i / (n || 90) * 2 * Math.PI)]);

    // Globe posé sur le plateau : dôme gradué, vu depuis le pôle
    function dome(b, nom, p, r, o = {}) {
        const c = surPlateau(p), F = FZ(c[0], c[1], c[2]);
        const profil = Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI / 2; return [r * Math.sin(a), Math.max(0.0001, r * Math.cos(a)), 1]; });
        let d = '';
        [0.28, 0.56, 0.84, 1.12].forEach(l => { d += G.arcOf(F, r * Math.sin(l), r * Math.cos(l), P, { slope: -Math.tan(l) }); });
        const meridiens = [];
        for (let i = 0; i < 12; i++) {
            const a = i * Math.PI / 6 + 0.2, ligne = [];
            for (let l = 0; l <= 1.4; l += 0.07) {
                const n = G.add3(G.mul3([Math.cos(a), Math.sin(a), 0], Math.cos(l)), [0, 0, Math.sin(l)]);
                if (G.dot3(n, V) > 0.03) ligne.push(at(G.add3(c, G.mul3(n, r))));
            }
            if (ligne.length > 1) meridiens.push(k.pathOf(ligne));
        }
        b.rond(nom + '.bague', c[0], c[1], r + 1.6, c[2], 1.1, { ton: 'mid' });
        b.poser({
            nom, at: [c[0], c[1], c[2] + r * 0.4], biais: 0.1,
            svg: `<g class="${o.classe || ''}">${k.solidSvg(G.solidOf(profil, F, P, { smooth: { slope: s => -s / Math.sqrt(Math.max(1e-6, r * r - s * s)) } }), { tone: 'hi', inner: ln(d, 'lo') + ln(meridiens.join(''), 'faint', { free: true }) })}</g>`,
            formes: A => [A.solid(F, profil, { name: nom })]
        });
    }
    // Planète sur tige
    function planete(b, nom, p, r, o = {}) {
        const c = surPlateau(p), h = o.h || r + 3;
        b.rond(nom + '.pied', c[0], c[1], Math.max(1.6, r * 0.6), c[2], 0.8, { ton: 'mid' });
        b.barre(nom + '.tige', [c[0], c[1], c[2] + 0.8], [c[0], c[1], c[2] + h - r * 0.9], 0.5, { ton: 'mid', biais: 0.05 });
        const F = FZ(c[0], c[1], c[2] + h);
        b.poser({
            nom, at: [c[0], c[1], c[2] + h], biais: 0.1,
            svg: `<g class="${o.classe || ''}">${o.avant || ''}${k.solidSvg(G.sphereOf([c[0], c[1], c[2] + h], r, P), { tone: 'hi', lit: !!o.lit, inner: r > 2 ? ln([-0.45, 0, 0.45].map(l => G.arcOf(F, r * Math.sin(l), r * Math.cos(l), P, { slope: -Math.tan(l) })).join(''), 'lo') : '' })}${o.apres || ''}</g>`,
            formes: A => [A.ball([c[0], c[1], c[2] + h], r, { name: nom })]
        });
        return [c[0], c[1], c[2] + h];
    }

    // Colonne de guidage du mécanisme d'arrivée (rail côté lecteur)
    function flamme(F, haut, bas, r, force) {
        if (force <= 0.01) return '';
        const L = haut - bas;
        const cone = (l, r0, r1) => G.solidOf([[-l, 0.05, 1], [-l * 0.75, r1 * 0.55, 1], [-l * 0.4, r1, 1], [-l * 0.12, (r0 + r1) / 2, 1], [0, r0]], F, P, { smooth: false, steps: 24 }).fill;
        return `<g class="flamme" style="opacity:${Math.min(1, force).toFixed(2)}">
            <path class="flamme-halo" d="${cone(L * 1.05, r * 1.7, r * 2.1)}"/><path class="flamme-1" d="${cone(L, r, r * 1.25)}"/>
            <path class="flamme-2" d="${cone(L * 0.72, r * 0.8, r * 0.85)}"/><path class="flamme-3" d="${cone(L * 0.42, r * 0.55, r * 0.5)}"/></g>`;
    }

    // Cadre (viewBox) autour d'une boîte du monde
    function cadre(x0, y0, z0, x1, y1, z1, marge) {
        const c = [];
        [x0, x1].forEach(x => [y0, y1].forEach(y => [z0, z1].forEach(z => c.push(at([x, y, z])))));
        const xs = c.map(p => p[0]), ys = c.map(p => p[1]), m = marge === undefined ? 14 : marge;
        const a = Math.min(...xs) - m, d = Math.min(...ys) - m;
        return [a, d, Math.max(...xs) + m - a, Math.max(...ys) + m - d];
    }

    return {
        G, k, P, V, PHI, SOCLE, PLATEAU, LARGEUR, HAUTEUR, at, ln, pts, seg, FX, FY, FZ, chantier, peinture, tourPeinte, arcs, cannelures, grille, face,
        socle, treillis, plateau, trajectoire, graver, cercle, dome, planete, surPlateau, flamme, cadre
    };
})();
