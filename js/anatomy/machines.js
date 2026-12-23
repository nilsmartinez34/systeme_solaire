// ============================================================================
// MACHINES : une maquette mécanique complète par mission. À gauche la fusée,
// au centre la trajectoire gravée, à droite le mécanisme d'arrivée.
// ============================================================================
const Machines = (() => {
    const A = Atelier, { G, k, P, ln, pts, seg, FX, FY, FZ, at } = A;
    const solide = (paths, o) => k.solidSvg(paths, Object.assign({ tone: 'mid' }, o));
    const VUE_FUSEE = A.cadre(-178, -42, 0, -98, 14, 236, 20);
    const VUE_PLATEAU = A.cadre(-64, -72, 0, 68, 60, 34, 16);
    const entre = (a, b, v) => a + (b - a) * v;

    // Colonne de guidage : un chariot y monte et descend en portant une pièce
    function colonne(b, x, y, haut, z0) {
        return A.treillis(b, 'colonne', x, y, 11, z0 || 4, haut, 'y');
    }
    function chariot(b, piece, x, y, z, versY) {
        b.dalle('chariot.' + piece, { x: x - 5, y, w: 10, d: 5, r: 0.8 }, z - 4, 8, { piece, ton: 'mid', pas: 2, bord: 0.4, biais: 2, dessus: pts([[x - 3.6, y + 2.5, z + 4], [x + 3.6, y + 2.5, z + 4]], 0.6) });
        b.dalle('bras.' + piece, { x: x - 1.4, y: y + 5, w: 2.8, d: versY - y - 5, r: 0 }, z - 1.4, 2.8, { piece, ton: 'mid', pas: 1, biais: 2, arete: 'lo' });
    }
    function sol(b, classe, reliefs) {
        const s = { x: 84, y: -62, w: 108, d: 118, r: 7 };
        b.dalle('sol.cadre', s, 0, 5, { rang: -3, ton: 'mid', bord: 0.8, pas: 6, dedans: ln(k.sideSeam(s, 3.4, P, 6), 'faint') });
        const bord = [[90, -52], [101, -57], [130, -58], [158, -56], [181, -57], [187, -46], [186, -10], [188, 18], [184, 44], [172, 51], [140, 50], [118, 52], [96, 49], [89, 36], [91, 4], [88, -28]];
        b.polygone('sol', bord, 5, 5, { rang: -2.9, ton: 'mid', dessus: `<g class="${classe}">${reliefs}</g>` });
        return 10;
    }
    const cratere = (x, y, r, z) => `<path class="creux doux" d="${k.ring(x, y, r * 0.78, z, P, 36)}"/>` + ln(k.ring(x, y, r, z, P, 40), 'lo') + ln(k.ring(x, y, r * 0.78, z, P, 36), 'mid') + ln(k.ring(x + r * 0.1, y + r * 0.12, r * 0.42, z, P, 24), 'faint');
    // Rocher : bloc irrégulier dont le sommet, plus petit, est décalé
    const rocher = (b, nom, x, y, r, z) => {
        const h = n => { const s = Math.sin(n * 12.9898 + x * 78.233 + y * 3.7) * 43758.5453; return s - Math.floor(s); };
        const c = Array.from({ length: 8 }, (_, i) => { const a = (i + 0.7 * h(i)) / 8 * Math.PI * 2, q = r * (0.72 + 0.42 * h(i + 20)); return [x + q * Math.cos(a) * 1.15, y + q * Math.sin(a) * 0.9]; });
        const dx = (h(40) - 0.5) * r * 0.45, dy = (h(41) - 0.5) * r * 0.45;
        const s = c.map((p, i) => [x + dx + (p[0] - x) * (0.52 + 0.22 * h(i + 60)), y + dy + (p[1] - y) * (0.52 + 0.22 * h(i + 60))]);
        const bas = c.map(p => at([p[0], p[1], z])), haut = s.map(p => at([p[0], p[1], z + r * 0.95]));
        const faces = c.map((p, i) => {
            const j = (i + 1) % 8, m = [(p[0] + c[j][0]) / 2 - x, (p[1] + c[j][1]) / 2 - y], n = G.unit3([m[0], m[1], r * 0.4]);
            return { v: G.dot3(n, A.V), l: Math.max(0, Math.min(3, Math.floor((n[1] * 0.75 - n[0] * 0.55 + 1) * 1.9))), d: k.pathOf([bas[i], bas[j], haut[j], haut[i]], true) };
        }).filter(q => q.v > -0.35).sort((p, q) => p.v - q.v);
        b.poser({
            nom, at: [x, y, z + r * 0.4],
            svg: faces.map(q => `<path class="iso-shade" data-shade="${q.l}" d="${q.d}"/>` + ln(q.d, 'lo')).join('') + `<path class="iso-top" d="${k.pathOf(haut, true)}"/>` + ln(k.pathOf(haut, true), 'mid'),
            formes: K => [K.extruded(c, z, r * 0.95, { name: nom })]
        });
    };
    // ======================================================================= ISS
    function iss(b) {
        A.socle(b, 'DEMO-2');
        Fusees.construire(b, 'falcon');
        // Deux orbites : la capsule, plus basse donc plus rapide, rattrape la station
        const R0 = 37, R1 = 48, tours = 2.25, route = [];
        for (let i = 0; i <= 260; i++) {
            const v = i / 260, a = 3.6 - v * tours * 2 * Math.PI, r = R0 + (R1 - R0) * Math.pow(v, 1.7);
            route.push([r * Math.cos(a), r * Math.sin(a)]);
        }
        const gravures = A.graver(A.cercle(R1), 'mid', true) + A.graver(A.cercle(R0), 'faint', true);
        const T = A.trajectoire(b, route);
        A.plateau(b, gravures);
        A.dome(b, 'globe', [0, 0], 30, { classe: 'astre-terre' });
        const O = A.surPlateau([0, 0]);
        b.poser({
            nom: 'cible', piece: 'cible', at: [O[0], O[1], O[2] + 5],
            svg: solide(k.cylinder(O[0], O[1], 1.9, O[2], 1, P, 20), { tone: 'hi' }) + solide(k.cylinder(O[0], O[1], 0.55, O[2] + 1, 5, P, 12), { tone: 'hi', crease: 'none' }) +
                solide(k.slabOf({ x: O[0] - 0.8, y: O[1] - 5, w: 1.6, d: 10, r: 0 }, O[2] + 6, 1.2, P, 1), { tone: 'hi' }) +
                solide(k.slabOf({ x: O[0] - 3.4, y: O[1] - 4.8, w: 6.8, d: 2.6, r: 0 }, O[2] + 7.2, 0.4, P, 1), { tone: 'hi' }) + solide(k.slabOf({ x: O[0] - 3.4, y: O[1] + 2.2, w: 6.8, d: 2.6, r: 0 }, O[2] + 7.2, 0.4, P, 1), { tone: 'hi' }),
            formes: K => [K.cylinder(O[0], O[1], 1.9, O[2], 1), K.slab({ x: O[0] - 3.4, y: O[1] - 5, w: 6.8, d: 10, r: 0 }, O[2] + 6, 1.8, {}, 1)]
        });

        // --- Station sur son mât (1 unité = 1 mètre)
        const cx = 122, cy = -6, zt = 62, zm = 56;
        b.rond('mat.pied', cx - 6, cy, 15, 0, 3, { ton: 'mid', bord: 0.6, dessus: pts(Array.from({ length: 8 }, (_, i) => [cx - 6 + 12.4 * Math.cos(i * 0.785), cy + 12.4 * Math.sin(i * 0.785), 3]), 0.7) + ln(k.ring(cx - 6, cy, 9, 3, P, 40), 'lo') });
        b.rond('mat.bague', cx - 6, cy, 5, 3, 5, { ton: 'hi', biais: 0.1, dessus: ln(k.knurl(cx - 6, cy, 5, 3, 8, 30, P), 'lo') });
        b.rond('mat', cx - 6, cy, 2.6, 8, 41.4, { ton: 'mid', arete: 'none', biais: 0.2, dessus: ln([18, 30, 42].map(z => k.sideArc(cx - 6, cy, 2.6, z, P, 20)).join(''), 'lo') });
        b.dalle('mat.etrier', { x: cx - 11, y: cy - 3.4, w: 10, d: 6.8, r: 1.4 }, 49.4, 4, { ton: 'hi', pas: 3, biais: 0.3, dessus: pts([[cx - 9.4, cy + 2, 53.4], [cx - 2.6, cy + 2, 53.4]], 0.6) });
        const Fm = FX(cx, cy, zm);
        const module = (nom, s0, s1, r, o = {}) => b.tourne(nom, Fm, [[s0, r * 0.55], [s0 + 1, r], [s1 - 1, r], [s1, r * 0.55]], {
            ton: 'hi', biais: o.biais, dedans: ln([0.3, 0.55, 0.8].map(t => G.arcOf(Fm, s0 + (s1 - s0) * t, r, P)).join(''), 'lo') + (o.dedans || '')
        });
        module('zvezda', -34, -21, 2.1);
        module('zaria', -21, -9, 2);
        module('unity', -9, -3, 2.3);
        module('destiny', -3, 6, 2.2, { dedans: k.fadedSvg(G.ribsOf(Fm, -2, 5, 2.2, 20, P, { fade: [0.1, 0.5], seams: true }), { tone: 'lo' }) });
        module('harmony', 6, 13, 2.3);
        b.tourne('port', Fm, [[13, 1.1], [14.6, 1.5], [15.6, 1.5]], { ton: 'hi', lit: true, dessus: ln(G.circleOf(Fm, 15.6, 0.9, P), 'mid') });
        const Fk = FY(cx + 9.5, cy, zm);
        b.tourne('kibo', Fk, [[-14, 1.2], [-13.2, 2.2], [-3.2, 2.2], [-2.3, 1.2]], { ton: 'hi', dedans: ln([-10, -6].map(s => G.arcOf(Fk, s, 2.2, P)).join(''), 'lo') });
        b.tourne('columbus', Fk, [[2.3, 1.2], [3.2, 2.2], [9, 2.2], [9.8, 1.1]], { ton: 'hi', dedans: ln([5, 7.4].map(s => G.arcOf(Fk, s, 2.2, P)).join(''), 'lo') });
        [-31, -17].forEach((s, i) => [-1, 1].forEach(q => b.dalle(`russe${i}${q}`, { x: cx + s - 1.6, y: q > 0 ? cy + 2.1 : cy - 13.1, w: 3.2, d: 11, r: 0 }, zm - 0.2, 0.4, {
            ton: 'hi', pas: 1, dessus: A.grille([cx + s - 1.6, q > 0 ? cy + 2.1 : cy - 13.1, zm + 0.2], [3.2, 0, 0], [0, 11, 0], 2, 8, 'lo')
        })));
        b.dalle('truss.pied', { x: cx - 2, y: cy - 1.6, w: 4, d: 3.2, r: 0.4 }, zm + 2.2, zt - zm - 2.2, { ton: 'mid', pas: 1, biais: 0.4 });

        // Poutre : neuf tronçons contreventés
        for (let i = 0; i < 9; i++) {
            const y0 = cy - 54 + i * 12, y1 = y0 + 12, x1 = cx + 1.7, h = 3.4;
            b.dalle('poutre' + i, { x: cx - 1.7, y: y0, w: 3.4, d: 12, r: 0 }, zt, h, {
                ton: 'hi', pas: 1, biais: 0.5,
                dessus: ln([0, 1, 2].map(j => seg([x1, y0 + j * 4, zt], [x1, y0 + j * 4 + 4, zt + h]) + seg([x1, y0 + j * 4, zt + h], [x1, y0 + j * 4 + 4, zt])).join(''), 'mid') +
                    ln([0, 1, 2].map(j => k.lineOnTop([cx - 1.7, y0 + j * 4], [x1, y0 + j * 4 + 4], zt + h, P)).join(''), 'lo')
            });
        }
        // Huit ailes solaires, deux voiles et un mât chacune
        [-49, -35, 35, 49].forEach((dy, j) => [-1, 1].forEach(q => {
            const y0 = cy + dy, z = zt + 1.4, xa = q > 0 ? cx + 4 : cx - 38, lg = 34;
            const voile = yy => {
                const p = { x: xa, y: yy, w: lg, d: 4.9, r: 0 };
                return solide(k.slabOf(p, z, 0.4, P, 1), { tone: 'hi', crease: 'none' }) + A.face([[xa, yy, z + 0.4], [xa + lg, yy, z + 0.4], [xa + lg, yy + 4.9, z + 0.4], [xa, yy + 4.9, z + 0.4]], 'cellules') +
                    A.grille([xa, yy, z + 0.4], [lg, 0, 0], [0, 4.9, 0], 14, 2, 'mid');
            };
            const F = FX(xa, y0, z + 0.4);
            b.poser({
                nom: `aile${j}${q}`, at: [xa + lg / 2, y0, z], biais: q > 0 ? 0.8 : 0.2,
                svg: voile(y0 - 5.6) + voile(y0 + 0.7) + solide(G.disc(q > 0 ? -2.3 : 0, q > 0 ? lg : lg + 2.3, 0.45, F, P), { tone: 'hi', crease: 'none' }),
                formes: K => [K.slab({ x: xa, y: y0 - 5.6, w: lg, d: 11.2, r: 0 }, z, 0.8, { name: `aile${j}${q}` }, 1)]
            });
        }));
        [-13, -5, 5].forEach((dy, i) => b.dalle('radiateur' + i, { x: cx - 26, y: cy + dy, w: 24, d: 6, r: 0 }, zt + 0.6, 0.6, { ton: 'mid', pas: 1, dessus: A.grille([cx - 26, cy + dy, zt + 1.2], [24, 0, 0], [0, 6, 0], 8, 1, 'lo') }));

        // --- Capsule sur son chariot, qui avance vers le port
        const xq = cx + 15.6;
        [cy - 8, cy + 5].forEach((y, i) => b.dalle('glissiere' + i, { x: 136, y, w: 54, d: 3, r: 0.6 }, 0, 2.4, { ton: 'mid', pas: 2, bord: 0.3, dessus: pts([[139, y + 1.5, 2.4], [187, y + 1.5, 2.4]], 0.6) }));
        const butee = { x: 133, y: cy - 10, w: 3, d: 20, r: 0.8 };
        b.dalle('butee', butee, 0, 6, { ton: 'mid', pas: 2, dessus: pts([[134.5, cy - 7.6, 6], [134.5, cy + 7.6, 6]], 0.6) });
        b.dalle('butee2', { x: 190, y: cy - 10, w: 3, d: 20, r: 0.8 }, 0, 6, { ton: 'mid', pas: 2, dessus: pts([[191.5, cy - 7.6, 6], [191.5, cy + 7.6, 6]], 0.6) });
        const xc = xq + 4.6;
        b.dalle('dragon.chariot', { x: xc - 6, y: cy - 9, w: 12, d: 18, r: 1.4 }, 2.4, 3.4, { piece: 'dragon', ton: 'mid', pas: 3, bord: 0.4, biais: 0.3, dessus: pts(k.corners({ x: xc - 6, y: cy - 9, w: 12, d: 18 }, 1.8).map(p => [p[0], p[1], 5.8]), 0.6) });
        b.rond('dragon.bague', xc, cy, 3, 5.8, 3, { piece: 'dragon', ton: 'hi', biais: 0.4, dessus: ln(k.knurl(xc, cy, 3, 5.8, 8.8, 20, P), 'lo') });
        b.rond('dragon.mat', xc, cy, 1.2, 8.8, zm - 2.1 - 8.8, { piece: 'dragon', ton: 'mid', arete: 'none', biais: 0.5, dessus: ln([22, 36].map(z => k.sideArc(xc, cy, 1.2, z, P, 14)).join(''), 'lo') });
        const Fd = FX(xq, cy, zm);
        b.poser({
            nom: 'dragon', piece: 'dragon', at: [xq + 4, cy, zm], biais: 1,
            svg: solide(G.solidOf([[0, 0.8], [0.6, 1.2], [4.2, 2.05], [4.8, 1.9]], Fd, P), { tone: 'hi', lit: true, inner: ln(G.arcOf(Fd, 3.9, 1.98, P, { slope: 0.23 }), 'lo') }) +
                solide(G.solidOf([[4.8, 1.85], [8.4, 1.85]], Fd, P), { tone: 'hi', lit: true, inner: A.cannelures(Fd, 5.4, 7.8, 1.85, 16) }) +
                ln(G.circleOf(Fd, 8.4, 1.2, P), 'mid') + [0.9, 1.5].map(a => { const p = at(G.pointOf(Fd, 2.6, 1.68, a)); return `<circle class="hublot" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r=".55"/>`; }).join(''),
            formes: K => [K.solid(Fd, [[0, 0.8], [0.6, 1.2], [4.2, 2.05], [4.8, 1.9]]), K.disc(Fd, 4.8, 8.4, 1.85)]
        });
        return {
            fusee: 'falcon', lieu: T.lieu, vue: A.cadre(84, -62, 0, 192, 50, 70, 10), detail: A.cadre(112, -26, 42, 188, 18, 70, 8),
            pieces(e) {
                const a = 3.6 - e.trajet * tours * 2 * Math.PI - (1 - e.trajet) * 1.9;
                return { cible: [R1 * Math.cos(a - 0.16), R1 * Math.sin(a - 0.16), 0], dragon: [34 * (1 - e.arrivee), 0, 0] };
            }
        };
    }

    // ======================================================== Satellite géostationnaire
    function geo(b) {
        A.socle(b, 'GEO');
        Fusees.construire(b, 'ariane');
        // Échelle vraie : l'orbite géostationnaire fait 6,61 rayons terrestres
        const Rt = 8, RG = Rt * 42164 / 6371, rp = Rt * (6371 + 250) / 6371, a = (RG + rp) / 2, ex = (RG - rp) / (RG + rp), route = [];
        const polaire = nu => { const r = a * (1 - ex * ex) / (1 + ex * Math.cos(nu)); return [r * Math.cos(-nu + 0.5), r * Math.sin(-nu + 0.5)]; };
        for (let i = 0; i <= 150; i++) {
            const E1 = solveKepler(Math.PI * 0.99999 * i / 150, ex);
            route.push(polaire(2 * Math.atan2(Math.sqrt(1 + ex) * Math.sin(E1 / 2), Math.sqrt(1 - ex) * Math.cos(E1 / 2))));
        }
        for (let i = 1; i <= 60; i++) { const an = -Math.PI + 0.5 - i / 60 * 2.2; route.push([RG * Math.cos(an), RG * Math.sin(an)]); }
        const ellipse = Array.from({ length: 120 }, (_, i) => polaire(i / 120 * 2 * Math.PI));
        const T = A.trajectoire(b, route);
        A.plateau(b, A.graver(A.cercle(RG), 'mid', true) + A.graver(ellipse, 'lo', true));
        A.dome(b, 'globe', [0, 0], Rt, { classe: 'astre-terre' });

        // --- Satellite sur son mât
        const x = 138, y = -4, z = 34, w = 22, h = 32;
        b.rond('mat.pied', x, y, 19, 0, 3.4, { ton: 'mid', bord: 0.6, dessus: ln(k.ring(x, y, 12, 3.4, P, 50), 'lo') + pts(Array.from({ length: 10 }, (_, i) => [x + 16 * Math.cos(i * 0.628), y + 16 * Math.sin(i * 0.628), 3.4]), 0.8) });
        b.rond('mat.bague', x, y, 7, 3.4, 5, { ton: 'hi', biais: 0.1, dessus: ln(k.knurl(x, y, 7, 3.4, 8.4, 40, P), 'lo') });
        b.rond('mat', x, y, 3.6, 8.4, 18, { ton: 'mid', arete: 'none', biais: 0.2, dessus: ln([14, 21].map(q => k.sideArc(x, y, 3.6, q, P, 20)).join(''), 'lo') });
        const Fz = FZ(x, y, 26.4);
        b.tourne('moteur', Fz, [[0, 6.4], [1.6, 5.2, 1], [4.4, 3, 1], [6.4, 2.4, 1]], { ton: 'hi', biais: 0.3, dedans: ln(G.arcOf(Fz, 1.4, 5.35, P, { slope: -0.8 }), 'lo') });
        b.rond('plancher', x, y, 9.6, 32.8, 1.2, { ton: 'mid', biais: 0.4 });

        const bus = { x: x - w / 2, y: y - w / 2, w, d: w, r: 0.6 }, xf = bus.x + w, yf = bus.y + w;
        // Panneaux : trois volets par côté, qui coulissent hors du paquet
        const Lp = 17, hp = 26, zp = z + 3;
        const volets = cote => e => {
            let s = '';
            const deploye = e.deploie, base = cote < 0 ? bus.y - 2 - Lp : yf + 2;
            const volet = i => {
                const yy = base + cote * (i * (Lp + 0.4)) * deploye, xx = x - 2 + i * 1.5;
                return solide(k.slabOf({ x: xx, y: yy, w: 1.1, d: Lp, r: 0 }, zp, hp, P, 1), { tone: 'hi', crease: 'lo' }) +
                    A.face([[xx + 1.1, yy, zp], [xx + 1.1, yy + Lp, zp], [xx + 1.1, yy + Lp, zp + hp], [xx + 1.1, yy, zp + hp]], 'cellules') +
                    A.grille([xx + 1.1, yy, zp], [0, Lp, 0], [0, 0, hp], 5, 8, 'mid');
            };
            for (let i = 0; i < 3; i++) s += volet(i);
            return s;
        };
        const boiteAile = c => K => [K.slab({ x: x - 2, y: c < 0 ? bus.y - 2 - 3 * Lp : yf + 2, w: 4.6, d: 3 * Lp, r: 0 }, zp, hp, {}, 1)];
        b.vivant('aile.fond', [x, bus.y - 20, z + 16], volets(-1), { formes: boiteAile(-1) });
        b.barre('aile.fond.axe', [x - 1, bus.y - 2.2, z + 16], [x - 1, bus.y, z + 16], 1.4, { ton: 'mid' });
        const lignesBus = ln(k.sideSeam(bus, z + 9, P, 4) + k.sideSeam(bus, z + 23, P, 4), 'lo');
        b.dalle('bus', bus, z, h, {
            ton: 'hi', bord: 0.7, biais: 1, dedans: lignesBus,
            dessus: A.face([[xf, bus.y + 3, z + 10.5], [xf, yf - 3, z + 10.5], [xf, yf - 3, z + 21.5], [xf, bus.y + 3, z + 21.5]], 'dore') + ln(k.pathOf([[xf, bus.y + 3, z + 10.5], [xf, yf - 3, z + 10.5], [xf, yf - 3, z + 21.5], [xf, bus.y + 3, z + 21.5]].map(at), true), 'mid') +
                A.grille([xf, bus.y + 3, z + 10.5], [0, w - 6, 0], [0, 0, 11], 4, 3, 'lo') +
                A.face([[bus.x + 3, yf, z + 25], [xf - 3, yf, z + 25], [xf - 3, yf, z + 30], [bus.x + 3, yf, z + 30]], 'creux') + ln(k.pathOf([[bus.x + 3, yf, z + 25], [xf - 3, yf, z + 25], [xf - 3, yf, z + 30], [bus.x + 3, yf, z + 30]].map(at), true), 'mid') +
                pts([[xf, bus.y + 1.6, z + 2], [xf, yf - 1.6, z + 2], [xf, bus.y + 1.6, z + h - 2], [xf, yf - 1.6, z + h - 2], [bus.x + 1.6, yf, z + 2], [xf - 1.6, yf, z + 2]], 0.6)
        });
        b.barre('aile.avant.axe', [x - 1, yf, z + 16], [x - 1, yf + 2.2, z + 16], 1.4, { ton: 'mid', biais: 2 });
        b.vivant('aile.avant', [x, yf + 20, z + 16], volets(1), { formes: boiteAile(1), biais: 2 });

        // Réflecteurs d'antenne et sources
        const parabole = (nom, c, axe, r, biais) => {
            const F = G.frameAlong(c, G.unit3(axe)), prof = Array.from({ length: 8 }, (_, i) => { const q = 1.4 + (r - 1.4) * i / 7; return [q * q / (r * 3.4), q, 1]; }), s1 = prof[7][0];
            b.poser({
                nom, at: c, biais,
                svg: solide(G.solidOf(prof, F, P, { smooth: { slope: s => Math.sqrt(r * 3.4 / Math.max(0.05, s)) / 2 } }), { tone: 'hi' }) + `<path class="creux doux" d="${G.circleOf(F, s1, r * 0.95, P)}"/>` +
                    ln([0.95, 0.7, 0.42].map(q => G.circleOf(F, s1 * (q * q * 0.8 + 0.2), r * q, P)).join(''), 'lo') + ln(G.circleOf(F, s1, r, P), 'hi') + ln(G.spokesOf(F, s1 * 0.6, r * 0.1, r * 0.95, 12, P), 'faint', { free: true }),
                formes: K => [K.solid(F, prof, { name: nom })]
            });
            return F;
        };
        b.dalle('tour.antennes', { x: x - 6, y: y - 6, w: 12, d: 12, r: 1.4 }, z + h, 7, { ton: 'hi', bord: 0.5, biais: 1.2, dedans: ln(k.sideSeam({ x: x - 6, y: y - 6, w: 12, d: 12, r: 1.4 }, z + h + 5, P, 4), 'lo') });
        [[-3, -3], [3, -3], [-3, 3], [3, 3]].forEach(([dx, dy], i) => b.tourne('cornet' + i, FZ(x + dx, y + dy, z + h + 7), [[0, 0.8], [1.6, 1, 1], [5, 2.2, 1]], { ton: 'hi', biais: 1.3 + i * 0.05, dessus: `<path class="creux" d="${G.circleOf(FZ(x + dx, y + dy, z + h + 7), 5, 1.7, P)}"/>` }));
        b.barre('reflecteur.bras', [xf, y, z + 27], [xf + 7, y, z + 31], 0.8, { ton: 'mid', biais: 2 });
        parabole('reflecteur', [xf + 8, y, z + 31.6], [0.45, 0.35, 0.9], 11, 3);
        [[xf - 2, yf], [bus.x + 2, yf]].forEach(([px, py], i) => b.tourne('propulseur' + i, FY(px, py, z + 5), [[0, 0.5], [2.4, 1.1]], { ton: 'mid', biais: 1.4 }));
        return {
            fusee: 'ariane', lieu: T.lieu, vue: A.cadre(118, -72, 0, 170, 62, 80, 8), detail: A.cadre(118, -72, 20, 170, 62, 80, 8),
            pieces: () => ({})
        };
    }

    // ================================================================= Apollo 11
    function apollo(b) {
        A.socle(b, 'APOLLO 11');
        Fusees.construire(b, 'saturn');
        // Trajectoire en huit, distances resserrées
        const terre = [-36, 12], lune = [42, -14], rT = 14, rL = 8.6, route = [];
        for (let i = 0; i <= 60; i++) { const a = 2.2 - i / 60 * 1.5 * 2 * Math.PI; route.push([terre[0] + rT * Math.cos(a), terre[1] + rT * Math.sin(a)]); }
        const p0 = route[60], av = route[59], t0 = [(p0[0] - av[0]) * 60, (p0[1] - av[1]) * 60];
        const aL = -0.5, p1 = [lune[0] + rL * Math.cos(aL), lune[1] + rL * Math.sin(aL)], t1 = [-Math.sin(aL) * 46, Math.cos(aL) * 46];
        for (let i = 1; i <= 90; i++) {
            const t = i / 90, h = [2 * t ** 3 - 3 * t * t + 1, t ** 3 - 2 * t * t + t, -2 * t ** 3 + 3 * t * t, t ** 3 - t * t];
            route.push([0, 1].map(j => h[0] * p0[j] + h[1] * t0[j] + h[2] * p1[j] + h[3] * t1[j]));
        }
        for (let i = 1; i <= 70; i++) { const a = aL + i / 70 * 2 * 2 * Math.PI; route.push([lune[0] + rL * Math.cos(a), lune[1] + rL * Math.sin(a)]); }
        const T = A.trajectoire(b, route);
        A.plateau(b, A.graver(A.cercle(rT, 60, ...terre), 'lo', true) + A.graver(A.cercle(rL, 48, ...lune), 'lo', true) + A.graver(route.slice(60, 151), 'mid'));
        A.dome(b, 'globe', terre, 10, { classe: 'astre-terre' });
        A.dome(b, 'globe.lune', lune, 5, { classe: 'astre-lune' });

        // --- Sol lunaire et colonne de descente
        const x = 138, y = -2;
        const Z = sol(b, 'regolithe', [[104, 32, 8], [166, 38, 7], [176, -34, 6], [118, 42, 3], [150, 44, 3.4], [98, -4, 3], [180, 6, 4]].map(c => cratere(c[0], c[1], c[2], 10)).join(''));
        colonne(b, x, -50, 150, 14);
        rocher(b, 'roche1', 178, 28, 4, Z); rocher(b, 'roche2', 95, 18, 3, Z); rocher(b, 'roche3', 128, 46, 2.6, Z); rocher(b, 'roche4', 170, -48, 4.4, Z);
        chariot(b, 'lm', x, -42.3, 50, y - 13);

        // --- Module lunaire « Eagle » (1 mètre = 8 unités)
        const octo = r => Array.from({ length: 8 }, (_, i) => { const a = (i + 0.5) * Math.PI / 4; return [x + r * Math.cos(a), y + r * Math.sin(a)]; });
        const lm = { piece: 'lm', ton: 'hi' };
        const pieds = [0, 1, 2, 3].map(i => i * Math.PI / 2 + 0).map(a => [Math.cos(a), Math.sin(a)]).sort((p, q) => p[0] * A.V[0] + p[1] * A.V[1] - q[0] * A.V[0] - q[1] * A.V[1]);
        const patte = (d, i) => {
            const n = [-d[1], d[0]], pad = [x + d[0] * 29, y + d[1] * 29], devant = i > 1, bi = devant ? 2.6 : -1;
            const haut = [x + d[0] * 15.5, y + d[1] * 15.5, 34], bas = [pad[0], pad[1], 12.4], mi = G.lerp3(haut, bas, 0.62);
            b.rond('semelle' + i, pad[0], pad[1], 4.2, Z, 1.5, { ...lm, biais: bi, bord: 0.3, dessus: ln(k.ring(pad[0], pad[1], 2.4, Z + 1.5, P, 24), 'lo') });
            b.barre('jambe' + i, bas, haut, 1.05, { ...lm, biais: bi + 0.3 });
            [-1, 1].forEach(q => b.barre(`contrefiche${i}${q}`, [x + d[0] * 14.6 + n[0] * 6 * q, y + d[1] * 14.6 + n[1] * 6 * q, 24], mi, 0.6, { ...lm, ton: 'mid', biais: bi + 0.2 }));
            b.boule('rotule' + i, mi, 1.5, { ...lm, biais: bi + 0.4 });
        };
        pieds.forEach((d, i) => { if (i < 2) patte(d, i); });
        const Ft = FZ(x, y, 13.4);
        b.vivant('lm.flamme', [x, y, 14], e => { const h = 13.6 + (1 - e.descente) * 84; return e.moteur > 0 ? A.flamme(FZ(x, y, h), h, Math.max(Z + 0.5, h - 30), 4.2, e.moteur) : ''; });
        b.tourne('lm.tuyere', Ft, [[0, 5.2], [2, 4.3, 1], [5, 2.6, 1], [7.6, 1.8, 1]], { ...lm, biais: 0.2, dedans: ln(G.arcOf(Ft, 1.4, 4.6, P, { slope: -0.45 }), 'lo') });
        const o1 = octo(16);
        b.polygone('lm.descente', o1, 21, 15, { ...lm, bord: 0.6, biais: 0.6, dedans: ln(k.ringSeam(o1, 24.5, P) + k.ringSeam(o1, 32.6, P), 'mid'), dessus: '' });
        const doree = [];
        for (let i = 0; i < 8; i++) {
            const p = o1[i], q = o1[(i + 1) % 8], n = G.unit3([(p[0] + q[0]) / 2 - x, (p[1] + q[1]) / 2 - y, 0]);
            if (G.dot3(n, A.V) < 0.05) continue;
            const m = (t, z) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, z];
            const cad = [m(0.12, 25.4), m(0.88, 25.4), m(0.88, 31.7), m(0.12, 31.7)];
            doree.push(A.face(cad, 'dore') + ln(k.pathOf(cad.map(at), true), 'mid') + ln(seg(m(0.12, 25.4), m(0.88, 31.7)) + seg(m(0.88, 25.4), m(0.12, 31.7)), 'lo'));
        }
        b.items[b.items.length - 1].svg += doree.join('');
        pieds.forEach((d, i) => { if (i > 1) patte(d, i); });
        // Échelle sur la jambe avant, orientée vers +y
        const ech = z => [x, y + 15.5 + (34 - z) / 21.6 * 13.5 + 1.4, z];
        const barreaux = [];
        for (let i = 0; i <= 8; i++) { const c = ech(16 + i * 1.9); barreaux.push(seg([c[0] - 2, c[1], c[2]], [c[0] + 2, c[1], c[2]])); }
        const g0 = ech(16), g1 = ech(31.2);
        b.poser({ nom: 'echelle', piece: 'lm', at: [x, y + 24, 24], biais: 4, svg: ln(barreaux.join('') + seg([g0[0] - 2, g0[1], g0[2]], [g1[0] - 2, g1[1], g1[2]]) + seg([g0[0] + 2, g0[1], g0[2]], [g1[0] + 2, g1[1], g1[2]]), 'hi'), formes: K => [K.tube([g0, g1], 2, {})] });
        b.dalle('perron', { x: x - 3.5, y: y + 14.8, w: 7, d: 6, r: 0.4 }, 36, 1, { ...lm, pas: 1, biais: 1.4, dessus: ln([1.5, 3, 4.5].map(q => k.lineOnTop([x - 3.5, y + 14.8 + q], [x + 3.5, y + 14.8 + q], 37, P)).join(''), 'lo') });

        // Étage de remontée
        const etr = { ...lm };
        b.rond('lm.interface', x, y, 10, 36, 1.6, { ...etr, ton: 'mid', biais: 0.9 });
        b.dalle('lm.arriere', { x: x - 10, y: y - 13, w: 20, d: 6, r: 1 }, 39, 13, { ...etr, ton: 'mid', biais: 1, dedans: ln(k.sideSeam({ x: x - 10, y: y - 13, w: 20, d: 6, r: 1 }, 45, P, 4), 'lo') });
        b.boule('reservoir.g', [x - 13, y - 1, 44], 5, { ...etr, biais: 1 });
        const Fc = FY(x, y, 47);
        const milieu = [[-9, -9], [-3, -11], [7, -11], [10, -6], [10, 5], [6, 9.6], [-5, 9.6], [-9, 5]];
        const Fmil = G.frameOf([x, y - 7, 48], [0, 1, 0], [1, 0, 0], [0, 0, 1]);
        const pm = [[-10, -10], [10, -10], [11, -3], [10, 6], [6, 10], [-6, 10], [-10, 6], [-11, -3]];
        b.poser({ nom: 'lm.corps', piece: 'lm', at: [x, y - 1.5, 48], biais: 1.2, svg: solide(G.prismOf(Fmil, pm, 0, 11, P), { tone: 'hi', crease: 'lo' }), formes: K => [K.prism(Fmil, pm, 0, 11, { name: 'lm.corps' })] });
        const Fcab = G.frameOf([x, y + 4, 47.6], [0, 1, 0], [1, 0, 0], [0, 0, 1]);
        const visage = [[-7.6, -8.6], [7.6, -8.6], [8.6, 0], [6.4, 7.4], [-6.4, 7.4], [-8.6, 0]];
        const fz = (u, v2) => [x + u, y + 14, 47.6 + v2];
        const fenetre = q => { const t = [[1.6, 5.4], [5.8, 4.2], [3.4, 0.2]].map(p => fz(p[0] * q, p[1])); return A.face(t, 'vitre') + ln(k.pathOf(t.map(at), true), 'hi'); };
        const porte = [fz(-2.6, -7.8), fz(2.6, -7.8), fz(2.6, -2.4), fz(-2.6, -2.4)];
        b.poser({
            nom: 'lm.cabine', piece: 'lm', at: [x, y + 9, 47.6], biais: 1.6,
            svg: solide(G.prismOf(Fcab, visage, 0, 10, P), { tone: 'hi', lit: true }) + fenetre(-1) + fenetre(1) + A.face(porte, 'creux') + ln(k.pathOf(porte.map(at), true), 'hi') + pts([fz(1.8, -5), fz(-7, -7.4), fz(7, -7.4), fz(7.6, 0), fz(-7.6, 0), fz(-5.6, 6.4), fz(5.6, 6.4)], 0.55, 'hi'),
            formes: K => [K.prism(Fcab, visage, 0, 10, { name: 'lm.cabine' })]
        });
        b.boule('reservoir.d', [x + 14.6, y - 1, 44], 5, { ...etr, biais: 1.8, dedans: ln(G.arcOf(FZ(x + 14.6, y - 1, 44), 0, 5, P), 'lo') });
        b.rond('lm.ecoutille', x, y - 1.5, 4.6, 58, 2.4, { ...etr, biais: 2, dessus: ln(k.ring(x, y - 1.5, 3, 60.4, P, 28), 'mid') + pts([0, 1, 2, 3, 4, 5].map(i => [x + 3.8 * Math.cos(i * 1.047), y - 1.5 + 3.8 * Math.sin(i * 1.047), 60.4]), 0.45) });
        [[-11.4, 8], [11.4, 8], [11.4, -10]].forEach(([dx, dy], i) => {
            const c = [x + dx, y + dy, 53];
            b.barre('rcs.bras' + i, [x + dx * 0.8, y + dy * 0.8, 51.5], c, 0.5, { ...etr, ton: 'mid', biais: 2 });
            b.poser({
                nom: 'rcs' + i, piece: 'lm', at: c, biais: 2.4,
                svg: [[0, 0, -1], [1, 0, 0], [0, 1, 0], [0, 0, 1]].map(d => solide(G.solidOf([[0.6, 0.45], [2.8, 1.15]], G.frameAlong(c, d), P), { tone: 'hi' })).join('') + solide(k.slabOf({ x: c[0] - 0.9, y: c[1] - 0.9, w: 1.8, d: 1.8, r: 0.2 }, c[2] - 0.9, 1.8, P, 1), { tone: 'hi' }),
                formes: K => [K.ball(c, 2.2)]
            });
        });
        const Fa = G.frameAlong([x + 7, y - 7, 66], G.unit3([0.5, 0.55, 0.66]));
        b.barre('lm.antenne.mat', [x + 6, y - 6, 57.6], [x + 7, y - 7, 65.6], 0.45, { ...etr, ton: 'mid', biais: 2.2 });
        b.tourne('lm.antenne', Fa, [[0, 0.8], [0.8, 2.4, 1], [2, 4]], { ...etr, biais: 2.6, dessus: `<path class="creux doux" d="${G.circleOf(Fa, 2, 3.6, P)}"/>` + ln(G.circleOf(Fa, 1.6, 2, P), 'lo') });

        // Drapeau, planté après l'alunissage
        const dx = 108, dy = 14;
        b.poser({
            nom: 'drapeau', piece: 'drapeau', at: [dx + 6, dy, 30], biais: 3, opacite: 'drapeau',
            svg: solide(k.cylinder(dx, dy, 1.5, Z, 0.8, P, 16)) + solide(k.cylinder(dx, dy, 0.42, Z + 0.8, 31, P, 10), { tone: 'hi', crease: 'none' }) +
                solide(k.slabOf({ x: dx + 0.4, y: dy - 0.3, w: 16, d: 0.6, r: 0 }, Z + 21.6, 10, P, 1), { tone: 'hi', lit: true }) +
                [0, 2, 4, 6].map(q => { const g = q > 2 ? 7 : 0.4, z0 = Z + 21.6 + q * 1.43; return A.face([[dx + g, dy + 0.3, z0], [dx + 16.4, dy + 0.3, z0], [dx + 16.4, dy + 0.3, z0 + 1.43], [dx + g, dy + 0.3, z0 + 1.43]], 'rayure'); }).join('') +
                A.face([[dx + 0.4, dy + 0.3, Z + 26.6], [dx + 7, dy + 0.3, Z + 26.6], [dx + 7, dy + 0.3, Z + 31.6], [dx + 0.4, dy + 0.3, Z + 31.6]], 'canton') +
                ln([1.43, 2.86, 4.29, 5.71, 7.14, 8.57].map(q => seg([dx + (q > 5 ? 7 : 0.4), dy + 0.3, Z + 21.6 + q], [dx + 16.4, dy + 0.3, Z + 21.6 + q])).join(''), 'mid'),
            formes: K => [K.slab({ x: dx, y: dy - 0.4, w: 16.4, d: 0.8, r: 0 }, Z, 31.6, {}, 1)]
        });
        return {
            fusee: 'saturn', lieu: T.lieu, vue: A.cadre(86, -62, 0, 192, 54, 146, 8), detail: A.cadre(98, -36, 6, 176, 34, 66, 6),
            pieces: e => ({ lm: [0, 0, 84 * (1 - e.descente)], drapeau: [0, 0, 8 * (1 - e.drapeau)] })
        };
    }

    // =========================================================== Mars : Perseverance
    const JD = { mars0: jourJ2000(2020, 6, 30, 11, 50), mars1: jourJ2000(2021, 1, 18, 20, 55) };
    const lieuPlanete = (id, t) => eclipticPosition(astre(id), t);
    function transfert(id0, t0, id1, t1, n) {
        const p = lieuPlanete(id0, t0), q = lieuPlanete(id1, t1);
        return propager(p, lambert(p, q, t1 - t0), t1 - t0, n).map(s => Object.assign(s, { jour: t0 + s.t }));
    }
    function mars(b) {
        A.socle(b, 'MARS 2020');
        Fusees.construire(b, 'atlas');
        // Vraie géométrie : positions de la Terre au départ et de Mars à l'arrivée
        const ech = 33, vol = transfert('terre', JD.mars0, 'mars', JD.mars1, 200);
        const pos = p => [p.x * ech, -p.y * ech];
        const orbite = id => Array.from({ length: 120 }, (_, i) => pos(lieuPlanete(id, i / 120 * orbitalPeriodDays(astre(id).a))));
        const T = A.trajectoire(b, vol.map(pos));
        A.plateau(b, A.graver(orbite('terre'), 'mid', true) + A.graver(orbite('mars'), 'mid', true));
        A.planete(b, 'soleil', [0, 0], 5, { classe: 'astre-soleil', lit: true, h: 9 });
        A.planete(b, 'terre', pos(vol[0]), 3.2, { classe: 'astre-terre' });
        A.planete(b, 'mars', pos(vol[200]), 2.4, { classe: 'astre-mars' });

        // --- Sol martien, colonne et grue volante
        const x = 138, y = 0;
        const rides = [];
        for (let i = 0; i < 9; i++) { const l = []; for (let j = 0; j <= 60; j++) l.push([95 + i * 9.6 + 1.7 * Math.sin(j * 0.16 + i * 1.7), 24 + i % 3 * 2 + j * 0.3]); rides.push(k.onTop(l, 10, P)); }
        const Z = sol(b, 'rouille', cratere(172, -30, 8, 10) + cratere(100, -26, 5, 10) + cratere(180, 22, 4, 10) + ln(rides.join(''), 'lo', { free: true }));
        colonne(b, x, -50, 166, 14);
        rocher(b, 'roche1', 176, 0, 4.4, Z); rocher(b, 'roche2', 98, 10, 4, Z); rocher(b, 'roche3', 164, 42, 3, Z); rocher(b, 'roche4', 110, 44, 2.4, Z); rocher(b, 'roche5', 104, -46, 5, Z);

        // Astromobile (1 mètre = 9 unités)
        const rv = { piece: 'rover', ton: 'hi' };
        const roue = (i, wx, cote) => {
            const wy = y + cote * 12.6, F = FY(wx, wy, Z + 3.6), r = 3.6;
            b.tourne(`roue${i}${cote}`, F, [[-2, r * 0.8], [-1.7, r], [1.7, r], [2, r * 0.8]], {
                ...rv, biais: cote > 0 ? 3 : -2, dedans: A.k.fadedSvg(G.ribsOf(F, -1.7, 1.7, r, 26, P, { fade: [0.05, 0.4] }), { tone: 'mid' }),
                dessus: ln(G.circleOf(F, 2, r * 0.56, P) + G.circleOf(F, 2, r * 0.2, P), 'mid') + ln(G.spokesOf(F, 2, r * 0.2, r * 0.56, 6, P), 'mid')
            });
        };
        const xs = [x - 12.5, x, x + 12.5];
        const bogie = cote => {
            const wy = y + cote * 9.6, bi = cote > 0 ? 2.6 : -1.6, m = [x + 5.5, wy, Z + 9.4], q = [x - 6.4, wy, Z + 6.6];
            b.barre('rocker.a' + cote, [xs[2], wy, Z + 4.4], m, 0.75, { ...rv, biais: bi });
            b.barre('rocker.b' + cote, m, q, 0.75, { ...rv, biais: bi });
            b.barre('rocker.c' + cote, [xs[0], wy, Z + 4.2], q, 0.7, { ...rv, biais: bi });
            b.barre('rocker.d' + cote, q, [xs[1], wy, Z + 4.2], 0.7, { ...rv, biais: bi });
            b.boule('pivot.a' + cote, m, 1.3, { ...rv, biais: bi + 0.2 });
            b.boule('pivot.b' + cote, q, 1.2, { ...rv, biais: bi + 0.2 });
        };
        [0, 1, 2].forEach(i => roue(i, xs[i], -1));
        bogie(-1);
        const caisse = { x: x - 12, y: y - 7.6, w: 26, d: 15.2, r: 1 };
        b.dalle('caisse', caisse, Z + 9, 6.4, {
            ...rv, bord: 0.4, biais: 1, dedans: ln(k.sideSeam(caisse, Z + 13.4, P, 4), 'mid'),
            dessus: ln(k.planOutline(k.insetPlan(caisse, 1.4), Z + 15.4, P, 4), 'lo') + pts(k.corners(caisse, 2.6).map(p => [p[0], p[1], Z + 15.4]), 0.6) +
                [0, 1, 2, 3].map(i => { const s = [[x - 8 + i * 5, y + 7.6, Z + 10], [x - 5 + i * 5, y + 7.6, Z + 10], [x - 5 + i * 5, y + 7.6, Z + 12.4], [x - 8 + i * 5, y + 7.6, Z + 12.4]]; return A.face(s, i === 1 ? 'dore' : 'creux') + ln(k.pathOf(s.map(at), true), 'mid'); }).join('')
        });
        const Fr = G.frameAlong([x - 12.4, y, Z + 13], G.unit3([-0.86, 0, 0.5]));
        b.tourne('rtg', Fr, [[0, 2], [1, 2.9], [8, 2.9], [9, 2]], { ...rv, biais: 0.6, dedans: k.fadedSvg(G.ribsOf(Fr, 1, 8, 2.9, 14, P, { fade: [0.02, 0.3] }), { tone: 'hi' }) });
        b.rond('antenne.pied', x - 6, y + 3, 0.9, Z + 15.4, 2.6, { ...rv, ton: 'mid', pas: 14, biais: 1.4 });
        const hex = Array.from({ length: 6 }, (_, i) => [x - 6 + 3.6 * Math.cos(i * 1.047), y + 3 + 3.6 * Math.sin(i * 1.047)]);
        b.polygone('antenne', hex, Z + 18, 0.8, { ...rv, biais: 1.6, dessus: ln([0, 1, 2].map(i => k.lineOnTop(hex[i], hex[i + 3], Z + 18.8, P)).join(''), 'lo') });
        b.rond('mat.pied', x + 9, y - 4, 1.8, Z + 15.4, 1.4, { ...rv, ton: 'mid', biais: 1.4 });
        b.rond('mat', x + 9, y - 4, 0.95, Z + 16.8, 10, { ...rv, arete: 'none', biais: 1.5, dessus: ln([20, 23].map(q => k.sideArc(x + 9, y - 4, 0.95, Z + q, P, 12)).join(''), 'lo') });
        const tete = { x: x + 7, y: y - 7.6, w: 3.8, d: 7.2, r: 0.5 };
        b.dalle('tete', tete, Z + 26.8, 3.6, {
            ...rv, pas: 2, biais: 1.7,
            dessus: [[-5.9, 1.05], [-3.2, 0.6], [-1.9, 0.6]].map(([dy2, r]) => `<path class="vitre" d="${k.sideRing([x + 10.8, y + dy2, Z + 28.6], r, 'x', P)}"/>` + ln(k.sideRing([x + 10.8, y + dy2, Z + 28.6], r, 'x', P), 'hi')).join('')
        });
        // Bras et foreuse à l'avant
        const e0 = [x + 14, y + 4, Z + 12], e1 = [x + 21, y + 4, Z + 15], e2 = [x + 24, y + 4, Z + 7.6];
        b.barre('bras1', e0, e1, 0.8, { ...rv, biais: 2.2 }); b.boule('coude', e1, 1.3, { ...rv, biais: 2.4 }); b.barre('bras2', e1, e2, 0.7, { ...rv, biais: 2.5 });
        b.dalle('tourelle', { x: e2[0] - 1.8, y: e2[1] - 2.2, w: 3.6, d: 4.4, r: 0.6 }, Z + 4.4, 3.4, { ...rv, pas: 2, biais: 2.7 });
        b.rond('foret', e2[0], e2[1], 0.6, Z + 1.8, 2.6, { ...rv, pas: 12, biais: 2.6 });
        bogie(1);
        [0, 1, 2].forEach(i => roue(i, xs[i], 1));

        // Étage de descente : châssis, réservoirs, quatre blocs moteurs
        const H = 74, gr = { piece: 'grue', ton: 'hi' };
        chariot(b, 'grue', x, -42.3, H + 4, y - 14);
        const cha = { x: x - 13, y: y - 13, w: 26, d: 26, r: 4 };
        const hautRover = Z + 15.4;
        b.vivant('cables', [x, y, H - 14], e => {
            const zg = H + e.grueZ, zr = hautRover + e.roverZ;
            if (e.cable <= 0.01) return '';
            const pa = [[-8, -5], [10, -5], [1, 6]], haut2 = [[-2.4, -2], [2.4, -2], [0, 2.4]], bout = entre(zg - 3, zr, e.cable);
            return pa.map((p, i) => ln(seg([x + haut2[i][0], y + haut2[i][1], zg - 3], [x + entre(haut2[i][0], p[0], e.cable), y + entre(haut2[i][1], p[1], e.cable), bout]), 'hi', { free: true })).join('') + (e.cable > 0.99 ? pts(pa.map(p => [x + p[0], y + p[1], zr]), 0.9, 'hi') : '');
        }, { biais: 4 });
        b.rond('treuil', x, y, 4, H - 3, 3, { ...gr, biais: 5, dessus: ln(k.knurl(x, y, 4, H - 3, H, 26, P), 'lo') });
        const bloc = (cxn, cyn, i) => {
            const c = [x + cxn * 15.5, y + cyn * 15.5], devant = cxn * A.V[0] + cyn * A.V[1] > 0, bi = devant ? 7 : 4.6;
            b.barre('moteur.bras' + i, [x + cxn * 10.6, y + cyn * 10.6, H + 2], [c[0], c[1], H + 2], 1.1, { ...gr, ton: 'mid', biais: bi });
            const Fb = FZ(c[0], c[1], H - 5);
            b.vivant('moteur.flamme' + i, [c[0], c[1], H - 10], e => e.retro > 0 ? A.flamme(FZ(c[0], c[1], H - 5 + e.grueZ), H - 5 + e.grueZ, H - 23 + e.grueZ, 1.9, e.retro) : '', { biais: bi + 0.1 });
            b.tourne('moteur' + i, Fb, [[0, 2.4], [2, 1.9, 1], [4.4, 1, 1], [4.4, 1.9], [8.4, 1.9]], { ...gr, biais: bi + 0.2, dedans: ln(G.arcOf(Fb, 6.4, 1.9, P), 'lo') });
        };
        const coins = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(p => p.map(q => q * 0.86)).sort((p, q) => p[0] * A.V[0] + p[1] * A.V[1] - q[0] * A.V[0] - q[1] * A.V[1]);
        coins.slice(0, 1).forEach((c, i) => bloc(c[0], c[1], i));
        b.dalle('chassis', cha, H, 4, { ...gr, bord: 0.5, pas: 5, biais: 5.4, dedans: ln(k.sideSeam(cha, H + 2, P, 5), 'lo'), dessus: ln(k.planOutline(k.insetPlan(cha, 2.4), H + 4, P, 5), 'lo') + pts(k.corners(cha, 4).map(p => [p[0], p[1], H + 4]), 0.7) });
        [[-5.6, -5.6], [5.6, -5.6], [0, 5.4]].map(p => [x + p[0], y + p[1]]).forEach(([px, py], i) => {
            b.rond('cuve.bague' + i, px, py, 3.4, H + 4, 1.2, { ...gr, ton: 'mid', biais: 5.6 + i * 0.1 });
            b.boule('cuve.haute' + i, [px, py, H + 9.4], 5, { ...gr, biais: 5.8 + i * 0.1, dedans: ln(G.arcOf(FZ(px, py, H + 9.4), 0, 5, P), 'lo') });
        });
        coins.slice(1).forEach((c, i) => bloc(c[0], c[1], i + 1));
        return {
            fusee: 'atlas', lieu: T.lieu, vol, vue: A.cadre(86, -62, 0, 192, 54, 160, 8), detail: A.cadre(104, -30, 6, 172, 30, 46, 6),
            pieces: e => ({ rover: [0, 0, e.roverZ], grue: [0, 0, e.grueZ] })
        };
    }

    // ================================================================= Voyager 2
    const ETAPES = [
        ['terre', jourJ2000(1977, 7, 20, 14, 29)], ['jupiter', jourJ2000(1979, 6, 9, 22, 29)], ['saturne', jourJ2000(1981, 7, 26, 3, 24)],
        ['uranus', jourJ2000(1986, 0, 24, 17, 59)], ['neptune', jourJ2000(1989, 7, 25, 3, 56)]
    ];
    function voyager(b) {
        A.socle(b, 'VOYAGER 2');
        Fusees.construire(b, 'titan');
        const vol = [];
        for (let i = 0; i < 4; i++) {
            const t = transfert(ETAPES[i][0], ETAPES[i][1], ETAPES[i + 1][0], ETAPES[i + 1][1], 70);
            vol.push(...(i ? t.slice(1) : t));
        }
        // Distances resserrées par racine carrée, angles réels, tournés pour dégager le bord avant
        const tourne = 0.9, pos = p => { const r = Math.hypot(p.x, p.y), q = 10.1 * Math.sqrt(r), a = -Math.atan2(p.y, p.x) + tourne; return [q * Math.cos(a), q * Math.sin(a)]; };
        const orbite = id => Array.from({ length: 140 }, (_, i) => pos(lieuPlanete(id, i / 140 * orbitalPeriodDays(astre(id).a))));
        const T = A.trajectoire(b, vol.map(pos), { bille: 2.1 });
        A.plateau(b, ETAPES.map(e => A.graver(orbite(e[0]), e[0] === 'terre' ? 'lo' : 'mid', true)).join(''));
        A.planete(b, 'soleil', [0, 0], 3.6, { classe: 'astre-soleil', lit: true, h: 7 });
        const rayons = { terre: 1.5, jupiter: 4.6, saturne: 3.8, uranus: 2.7, neptune: 2.7 };
        ETAPES.forEach(([id], i) => {
            const p = pos(vol[i * 70]), l = Math.hypot(p[0], p[1]), r = rayons[id], q = [p[0] * (1 + (r + 2.6) / l), p[1] * (1 + (r + 2.6) / l)];
            const o = { classe: 'astre-' + id, h: r + 4 };
            if (id === 'saturne') {
                const c = A.surPlateau(q, r + 4), F = G.frameAlong(c, G.unit3([0.2, -0.35, 1]));
                const demi = (a0, a1) => { let s = ''; const n = 30, haut = [], bas = []; for (let j = 0; j <= n; j++) { const a = a0 + (a1 - a0) * j / n; haut.push(at(G.pointOf(F, 0, r * 2.15, a))); bas.push(at(G.pointOf(F, 0, r * 1.35, a))); } s += `<path class="anneau" d="${k.pathOf([...haut, ...bas.reverse()], true)}"/>`; return s; };
                const f = G.angleToward(F, A.V);
                o.avant = demi(f + Math.PI / 2, f + Math.PI * 1.5);
                o.apres = demi(f - Math.PI / 2, f + Math.PI / 2);
            }
            A.planete(b, id, q, r, o);
        });

        // --- Sonde sur son mât (1 mètre = 9 unités)
        const x = 132, y = -32, z = 60;
        b.rond('mat.pied', x, y, 17, 0, 3.2, { ton: 'mid', bord: 0.6, dessus: ln(k.ring(x, y, 11, 3.2, P, 48), 'lo') + pts(Array.from({ length: 8 }, (_, i) => [x + 14 * Math.cos(i * 0.785), y + 14 * Math.sin(i * 0.785), 3.2]), 0.8) });
        b.rond('mat.bague', x, y, 6, 3.2, 5, { ton: 'hi', biais: 0.1, dessus: ln(k.knurl(x, y, 6, 3.2, 8.2, 34, P), 'lo') });
        b.rond('mat', x, y, 2.8, 8.2, z - 12.2, { ton: 'mid', arete: 'none', biais: 0.2, dessus: ln([18, 30, 42].map(q => k.sideArc(x, y, 2.8, q, P, 18)).join(''), 'lo') });
        b.rond('mat.plateau', x, y, 5.4, z - 4, 4, { ton: 'hi', biais: 0.3, dessus: ln(k.knurl(x, y, 5.4, z - 4, z, 26, P), 'faint') });

        // Générateurs nucléaires, derrière à gauche
        b.barre('rtg.perche', [x - 28, y - 4, z + 2.6], [x - 6.6, y - 2, z + 2.6], 0.6, { piece: 'rtg', ton: 'mid', biais: -1 });
        [0, 1, 2].forEach(i => {
            const F = G.frameAlong([x - 36 + i * 6.4, y - 4.6 + i * 0.4, z + 2.6], [1, 0, 0]);
            b.tourne('rtg' + i, F, [[0, 1.2], [0.5, 1.9], [5, 1.9], [5.6, 1.2]], { piece: 'rtg', ton: 'hi', biais: -0.8 + i * 0.05, dedans: k.fadedSvg(G.ribsOf(F, 0.5, 5, 1.9, 12, P, { fade: [0.02, 0.3] }), { tone: 'hi' }) });
        });
        // Antennes fouet
        b.barre('fouet1', [x - 4, y - 7, z + 3], [x - 24, y - 34, z - 8], 0.32, { ton: 'mid', biais: -2 });
        b.barre('fouet2', [x + 4, y - 7, z + 3], [x + 30, y - 34, z - 8], 0.32, { ton: 'mid', biais: -2 });

        // Caisson à dix faces
        const deca = Array.from({ length: 10 }, (_, i) => [x + 8.2 * Math.cos(i * 0.6283 + 0.2), y + 8.2 * Math.sin(i * 0.6283 + 0.2)]);
        const baies = [];
        for (let i = 0; i < 10; i++) {
            const p = deca[i], q = deca[(i + 1) % 10], n = G.unit3([(p[0] + q[0]) / 2 - x, (p[1] + q[1]) / 2 - y, 0]);
            if (G.dot3(n, A.V) < 0.05) continue;
            const m = (t, h) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, z + h], c = [m(0.12, 0.9), m(0.88, 0.9), m(0.88, 4.7), m(0.12, 4.7)];
            baies.push(A.face(c, i % 3 === 1 ? 'dore' : 'creux') + ln(k.pathOf(c.map(at), true), 'mid'));
        }
        b.polygone('caisson', deca, z, 5.6, { ton: 'hi', bord: 0.3, biais: 0.6, dessus: baies.join('') });
        // Disque d'or
        const Fo = G.frameAlong([x + 8.2 * Math.cos(1.0), y + 8.2 * Math.sin(1.0), z + 2.8], [Math.cos(1.0), Math.sin(1.0), 0]);
        b.poser({ nom: 'disque', at: G.pointOf(Fo, 0.4, 0, 0), biais: 1.5, svg: `<g class="or">${solide(G.disc(0, 0.7, 2.1, Fo, P), { tone: 'hi', lit: true })}</g>` + ln([1.6, 1.1, 0.5].map(r => G.circleOf(Fo, 0.7, r, P)).join(''), 'mid'), formes: K => [K.disc(Fo, 0, 0.7, 2.1)] });

        // Perche du magnétomètre : cinq tronçons télescopiques, treize mètres dehors
        const Fp = FY(x + 2, y + 7.8, z + 2.8);
        b.tourne('perche.etui', Fp, [[0, 2.4], [6, 2.4], [6.8, 1.9]], { ton: 'mid', biais: 2, dedans: k.fadedSvg(G.ribsOf(Fp, 0.8, 5.4, 2.4, 16, P, { fade: [0.1, 0.5], seams: true }), { tone: 'lo' }) });
        b.vivant('perche', [x + 2, y + 50, z + 2.8], e => {
            const n = 5, l = 21.5 * e.perche, s0 = 6.8;
            let s = '', d = '';
            for (let i = 0; i < n; i++) {
                const r = 1.45 - i * 0.2, a = s0 + i * l, c = a + l + 0.8;
                s += solide(G.disc(a, c, r, Fp, P), { tone: 'hi', crease: 'lo', inner: ln(G.ribsOf(Fp, a, c, r, 3, P, { twist: l / 9 }), 'lo') + ln(Array.from({ length: 4 }, (_, j) => G.arcOf(Fp, a + (c - a) * (j + 1) / 5, r, P)).join(''), 'mid') });
            }
            const f = s0 + n * l + 0.8;
            s += solide(G.solidOf([[f, 0.7], [f + 0.6, 1.8], [f + 3.6, 1.8], [f + 4.2, 1]], Fp, P), { tone: 'hi', lit: true, inner: ln(G.arcOf(Fp, f + 2.1, 1.8, P), 'mid') });
            return s;
        }, { biais: 40, formes: K => [K.disc(Fp, 6.8, 120, 1.5)] });

        // Perche scientifique et plateforme orientable, à droite
        const sc = { piece: 'science', ton: 'hi' };
        b.barre('science.perche', [x + 7, y + 1, z + 2.8], [x + 30, y + 1, z + 2.8], 0.7, { ...sc, ton: 'mid', biais: 2.4 });
        b.barre('science.tirant', [x + 6.6, y + 3, z + 5], [x + 20, y + 1.4, z + 3.2], 0.35, { ...sc, ton: 'mid', biais: 2.5 });
        b.dalle('science.boite', { x: x + 16, y: y - 0.6, w: 4, d: 3.4, r: 0.4 }, z + 3.5, 3, { ...sc, pas: 2, biais: 2.6 });
        b.rond('science.pivot', x + 31, y + 1, 2, z + 0.4, 4.6, { ...sc, biais: 2.8, dessus: ln(k.knurl(x + 31, y + 1, 2, z + 0.4, z + 5, 18, P), 'lo') });
        b.dalle('science.table', { x: x + 27.6, y: y - 3.4, w: 7.6, d: 9, r: 0.8 }, z + 5, 1.6, { ...sc, pas: 2, biais: 3 });
        const Fn = FY(x + 29.6, y - 2.6, z + 9), Fw = FY(x + 33.6, y - 0.6, z + 8.4);
        b.tourne('camera1', Fn, [[0, 1.5], [6, 1.5], [6.4, 1.8], [9, 1.8]], { ...sc, lit: true, biais: 3.2, dessus: `<path class="vitre" d="${G.circleOf(Fn, 9, 1.3, P)}"/>` });
        b.tourne('camera2', Fw, [[0, 1.2], [5, 1.2], [5.4, 1.5], [6.6, 1.5]], { ...sc, lit: true, biais: 3.4, dessus: `<path class="vitre" d="${G.circleOf(Fw, 6.6, 1.05, P)}"/>` });

        // Grande antenne de 3,7 mètres
        const Fa = FZ(x, y, z + 7.4), r = 16.6, q = 0.0245, prof = [2, 5, 8, 11, 14, r].map(u => [u * u * q, u, 1]);
        b.rond('antenne.cone', x, y, 3.4, z + 5.6, 2, { ton: 'mid', biais: 4 });
        const bord = prof[5][0], paroi = [];
        for (let u = 14; u > 2; u -= 3) paroi.push(G.circleOf(Fa, u * u * q + (bord - u * u * q) * 0.05, u, P));
        b.poser({
            nom: 'antenne', at: [x, y, z + 11], biais: 4.4,
            svg: solide(G.solidOf(prof, Fa, P, { smooth: { slope: s => 1 / (2 * q * Math.sqrt(Math.max(0.1, s) / q)) } }), { tone: 'hi', lit: true }) +
                `<path class="creux doux" d="${G.circleOf(Fa, bord, r - 0.5, P)}"/>` + `<path class="fond-clair" d="${G.circleOf(Fa, bord * 0.55, r * 0.62, P)}"/>` + ln(paroi.join(''), 'lo') + ln(G.circleOf(Fa, bord, r - 0.5, P), 'hi') + ln(G.circleOf(Fa, bord * 0.12, 3, P), 'hi'),
            formes: K => [K.solid(Fa, prof, { name: 'antenne' })]
        });
        const foyer = [x, y, z + 7.4 + 14];
        [0.6, 0.6 + 2.094, 0.6 + 4.189].forEach((a, i) => b.barre('trepied' + i, [x + 12 * Math.cos(a), y + 12 * Math.sin(a), z + 7.4 + 144 * q], [foyer[0] + 1.6 * Math.cos(a), foyer[1] + 1.6 * Math.sin(a), foyer[2]], 0.4, { ton: 'hi', biais: 5 }));
        b.tourne('source', FZ(x, y, z + 7.6), [[0, 1.5], [4, 0.9]], { ton: 'hi', biais: 4.8 });
        b.rond('sous-reflecteur', x, y, 2.6, foyer[2], 1.1, { ton: 'hi', biais: 5.4, bord: 0.2 });
        return {
            fusee: 'titan', lieu: T.lieu, vol, vue: A.cadre(94, -62, 0, 172, 84, 84, 6), detail: A.cadre(94, -58, 44, 172, 14, 84, 4),
            pieces: e => ({ rtg: [14 * (1 - e.perche), 0, 0], science: [-10 * (1 - e.perche), 0, 0] })
        };
    }

    // Matières réelles : blanc pour les coques, feuille d'or pour les protections thermiques, sols teintés
    const MATIERES = {
        iss: [[/^(zvezda|zaria|unity|destiny|harmony|kibo|columbus|poutre\d|radiateur\d|cible)$/, 'fuselage']],
        geo: [[/^(reflecteur|cornet\d|tour\.antennes)$/, 'fuselage'], [/^bus$/, 'feuille-or']],
        apollo: [[/^(sol|roche.*)$/, 'terrain-lune'], [/^(lm\.descente|semelle|jambe|contrefiche|rotule|perron)/, 'feuille-or'], [/^(lm\.(corps|arriere|ecoutille|antenne|cabine)|reservoir|rcs|drapeau)/, 'fuselage']],
        mars: [[/^(sol|roche.*)$/, 'terrain-mars'], [/^(caisse|tete|mat|antenne|bras\d|coude|tourelle|cuve\.haute\d)$/, 'fuselage']],
        voyager: [[/^(antenne|source|sous-reflecteur|science\.boite|camera\d)$/, 'fuselage']]
    };
    const FABRIQUES = { iss, geo, apollo, mars, voyager };
    const cache = {};
    function cles(items, corrections) {
        items.forEach((it, i) => {
            it.i = i;
            it.cle0 = (it.rang !== undefined ? it.rang * 1000 : it.cle !== undefined ? it.cle : G.dot3(it.at, A.V) + (it.biais || 0)) + ((corrections || {})[it.nom] || 0);
        });
    }
    // Construit la machine une seule fois et prépare le tri en profondeur
    function machine(cle) {
        if (cache[cle]) return cache[cle];
        const b = A.chantier(), m = FABRIQUES[cle](b);
        cles(b.items, (window.ORDRE_ANATOMY || {})[cle]);
        b.items.forEach(it => { const r = MATIERES[cle].find(q => q[0].test(it.nom)); it.matiere = r ? r[1] : ''; });
        m.items = b.items;
        return (cache[cle] = m);
    }

    // État complet de la machine -> position de chaque pièce
    function pieces(m, e) {
        const d = Fusees.positions(m.fusee, e.fusee);
        e.dec = d;
        const p = m.lieu(e.trajet);
        d.bille = [p[0], p[1], 0];
        d.curseur = [360 * e.global, 0, 0];
        return Object.assign(d, m.pieces(e));
    }
    // Fusée seule sur son pas de tir, figée au repos, pour l'écran de choix
    const FUSEES = { iss: 'falcon', geo: 'ariane', apollo: 'saturn', mars: 'atlas', voyager: 'titan' };
    function portrait(cle) {
        const b = A.chantier();
        A.socle(b, '');
        Fusees.construire(b, FUSEES[cle]);
        cles(b.items);
        const e = { global: 0, trajet: 0, envol: 0, flamme1: 0, flamme2: 0, dec: Fusees.positions(FUSEES[cle], { envol: 0, booster: 0, s1: 0, ecart: 0, coiffe: 0 }) };
        return b.items.filter(it => it.nom !== 'curseur').sort((p, q) => p.cle0 - q.cle0).map(it => it.vivant ? it.vivant(e) : it.svg).join('');
    }
    const profondeur = (it, d) => it.cle0 + (d[it.piece] ? G.dot3(d[it.piece], A.V) : 0);

    return { machine, pieces, profondeur, portrait, VUE_FUSEE, VUE_PLATEAU, ETAPES, JD, cles: Object.keys(FABRIQUES) };
})();
