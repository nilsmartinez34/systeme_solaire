// ============================================================================
// FUSÉES : cinq lanceurs à la même échelle (1 mètre = 1,6 unité), leur pas de tir
// et leur tour. Chaque étage est tenu par un bras coulissant sur la tour.
// ============================================================================
const Fusees = (() => {
    const { G, k, P, V, PHI, ln, pts, FZ, FX } = Atelier;
    const E = 1.6, X = -128, Y = -14, PONT = 13, B = 22;   // axe de la fusée, pont, base des étages
    const ENVOL = 46;

    // Hauteurs et rayons en mètres (valeurs publiées, arrondies)
    const PLANS = {
        falcon: {
            nom: 'Falcon 9 et Crew Dragon', hauteur: 65, rayon: 1.83, moteurs: 9,
            etages: [
                { piece: 's1', de: 0, a: 47.7, r: 1.83, arcs: [3, 14, 27], noir: [[41, 47.7]], cannele: null, jambes: true },
                { piece: 's2', de: 47.7, a: 57, r: 1.83, arcs: [49, 55.5], tuyere: 1.5 },
                { piece: 'cu', de: 57, a: 60.7, r: 1.83, noir: [[57.5, 60.2]], suite: [[60.7, 1.83], [61.3, 2.0], [64.2, 1.05, 1], [65, 0.75, 1]], hublots: 62 }
            ]
        },
        ariane: {
            nom: 'Ariane 5', hauteur: 52.5, rayon: 2.7, moteurs: 1, boosters: { n: 2, r: 1.53, h: 31.6 },
            etages: [
                { piece: 's1', de: 0, a: 30.5, r: 2.7, arcs: [2, 9, 22, 27], cannele: [27.5, 30.2], ton: 'hi' },
                { piece: 's2', de: 30.5, a: 35.5, r: 2.7, arcs: [32], cannele: [33, 35.2], tuyere: 0.9 },
                { piece: 'cu', de: 35.5, a: 37, r: 1.5, suite: [[37, 1.5], [37, 1.25], [41.5, 1.25], [41.5, 0.4], [43, 0.4]], lit: true },
                { piece: 'coiffe', de: 35.5, a: 45, r: 2.7, arcs: [36.5, 45], suite: [[45, 2.7, 1], [48, 2.35, 1], [50.6, 1.55, 1], [52.1, 0.7, 1], [52.5, 0.05, 1]] }
            ]
        },
        saturn: {
            nom: 'Saturn V', hauteur: 110.6, rayon: 5.05, moteurs: 5,
            etages: [
                { piece: 's1', de: 0, a: 42, r: 5.05, arcs: [4, 16, 20, 33], cannele: [16.2, 19.8], noir: [[37.5, 42]], damier: [[4.2, 15.8], [20.2, 32.8]], ailerons: true },
                { piece: 's2', de: 42, a: 67, r: 5.05, arcs: [47, 62], cannele: [42.4, 46.8], tuyere: 1.1, tuyeres: 5 },
                { piece: 's3', de: 67, a: 69, r: 5.05, suite: [[69, 5.05], [73, 3.3], [84.8, 3.3]], arcsHaut: [[75, 3.3], [83, 3.3]], noirHaut: [[78, 80.5, 3.3]], tuyere: 1.0 },
                { piece: 'cu', de: 84.8, a: 85, r: 3.3, suite: [[85, 3.3], [93.4, 1.95], [100.9, 1.95], [104.4, 0.4, 0], [104.4, 0.3], [107.8, 0.3], [107.8, 0.42], [110, 0.42], [110.6, 0.05]], arcsHaut: [[93.4, 1.95], [99.6, 1.95]], lit: true }
            ]
        },
        atlas: {
            nom: 'Atlas V 541', hauteur: 58.3, rayon: 1.9, moteurs: 2, boosters: { n: 4, r: 0.79, h: 19.5 },
            etages: [
                { piece: 's1', de: 0, a: 32.5, r: 1.9, arcs: [3, 18, 29], cannele: [18.4, 28.6], suite: [[32.5, 1.9], [36, 2.7]], ton: 'hi' },
                { piece: 's2', de: 36, a: 45, r: 1.53, arcs: [38, 43.5], tuyere: 0.75 },
                { piece: 'cu', de: 45, a: 45.6, r: 1.2, suite: [[45.6, 1.2], [46.4, 2.25], [47, 2.25], [49.4, 0.9]], lit: true },
                { piece: 'coiffe', de: 36, a: 51, r: 2.7, arcs: [37.2, 44, 51], suite: [[51, 2.7, 1], [54, 2.3, 1], [56.6, 1.4, 1], [58, 0.6, 1], [58.3, 0.05, 1]] }
            ]
        },
        titan: {
            nom: 'Titan IIIE Centaur', hauteur: 48.8, rayon: 1.53, moteurs: 2, boosters: { n: 2, r: 1.53, h: 26 },
            etages: [
                { piece: 's1', de: 0, a: 22.2, r: 1.53, arcs: [2, 12, 20], noir: [[20.4, 22]], ton: 'hi' },
                { piece: 's2', de: 22.2, a: 29.6, r: 1.53, arcs: [24, 28], suite: [[29.6, 1.53], [30.6, 2.13]], tuyere: 0.7 },
                { piece: 's3', de: 30.6, a: 39.6, r: 1.5, arcs: [32, 38], tuyere: 0.6 },
                { piece: 'cu', de: 39.6, a: 41, r: 0.7, suite: [[41, 0.7], [41, 0.95], [41.6, 0.95], [42.1, 1.85], [42.3, 1.85]], lit: true },
                { piece: 'coiffe', de: 30.6, a: 43, r: 2.13, arcs: [31.6, 37, 43], suite: [[43, 2.13, 1], [45.6, 1.7, 1], [47.7, 0.9, 1], [48.6, 0.35, 1], [48.8, 0.05, 1]] }
            ]
        }
    };

    const dirBooster = (n, i) => {
        const a = n === 2 ? [2.42, 2.42 + Math.PI][i] : [2.05, 2.8, 2.05 + Math.PI, 2.8 + Math.PI][i];
        return [Math.cos(a), Math.sin(a)];
    };

    function construire(b, cle) {
        const S = PLANS[cle], R = S.rayon * E, F = FZ(X, Y, B);
        const haut = B + S.hauteur * E;

        // --- Pas de tir : table, pont, plaque de protection, brides
        const table = { x: -154, y: -40, w: 52, d: 52, r: 3 }, pont = k.insetPlan(table, 3);
        const event = [];
        for (let i = 0; i < 5; i++) event.push(k.pathOf([[-141 + i * 6, 12, 2.6], [-138 + i * 6, 12, 2.6], [-138 + i * 6, 12, 7], [-141 + i * 6, 12, 7]].map(Atelier.at), true));
        for (let i = 0; i < 5; i++) event.push(k.pathOf([[-102, -27 + i * 6, 2.6], [-102, -24 + i * 6, 2.6], [-102, -24 + i * 6, 7], [-102, -27 + i * 6, 7]].map(Atelier.at), true));
        b.dalle('table', table, 0, 9.5, { bord: 0.8, pas: 5, dedans: ln(k.sideSeam(table, 8, P, 5), 'faint'), dessus: `<path class="creux" d="${event.join('')}"/>` });
        b.dalle('pont', pont, 9.5, PONT - 9.5, {
            bord: 0.5, pas: 5, biais: 0.05,
            dessus: ln(k.planOutline(k.insetPlan(pont, 2.5), PONT, P, 5), 'lo') + pts(k.corners(pont, 4.4).map(p => [p[0], p[1], PONT]), 0.8, 'hi')
        });
        const rp = Math.max(9, R + 5);
        b.rond('deflecteur', X, Y, rp, PONT, 1, { biais: 0.1, dessus: `<path class="creux" d="${k.ring(X, Y, rp - 3.4, PONT + 1, P, 60)}"/>` + pts(Array.from({ length: 16 }, (_, i) => [X + (rp - 1.6) * Math.cos(i * 0.3927), Y + (rp - 1.6) * Math.sin(i * 0.3927), PONT + 1]), 0.55) });
        b.vivant('lueur', [X, Y, PONT + 1.1], e => e.flamme1 > 0.02 ? `<path class="lueur" style="opacity:${(e.flamme1 * (1 - e.envol * 0.55)).toFixed(2)}" d="${k.ring(X, Y, rp + 9, PONT + 1, P, 40)}"/>` : '', { biais: 0.4 });

        // Quatre brides autour de la base
        (S.boosters ? [0.15, 1.35, 3.3, 4.5] : [0.785, 2.356, 3.927, 5.498]).forEach((a, i) => {
            const d = R + 1.9, bx = X + d * Math.cos(a), by = Y + d * Math.sin(a);
            b.dalle('bride' + i, { x: bx - 1.7, y: by - 1.7, w: 3.4, d: 3.4, r: 0.5 }, PONT + 1, 6.5, { ton: 'mid', pas: 2 });
            b.dalle('bride.tete' + i, { x: bx - 1.2 - Math.cos(a) * 0.6, y: by - 1.2 - Math.sin(a) * 0.6, w: 2.4, d: 2.4, r: 0.4 }, PONT + 7.5, 3, { ton: 'hi', pas: 2, biais: 0.1 });
        });

        // --- Tour et rail
        const tour = Atelier.treillis(b, 'tour', -168, Y, 14, 4, haut + 10, 'x');
        b.vivant('mat.tour', [-162, Y, tour.z1 + 1], e => {
            const h = e.dec.mat[2];
            if (h < 0.3) return '';
            const barre = (p, ton) => k.solidSvg(k.slabOf(p, tour.z1, h, P, 1), { tone: ton, crease: 'none' }), crans = [];
            for (let z = 4; z < h - 1; z += 5) crans.push(Atelier.seg([-158.8, Y - 1.6, tour.z1 + z], [-158.8, Y + 1.6, tour.z1 + z]));
            return barre({ x: -166, y: Y - 2.6, w: 5, d: 5.2, r: 0 }, 'mid') + barre({ x: -161, y: Y - 1.6, w: 2.2, d: 3.2, r: 0 }, 'hi') + ln(crans.join(''), 'lo');
        }, { biais: 0.2 });
        b.dalle('potence', { x: -172, y: Y - 1.5, w: 30, d: 3, r: 0.6 }, tour.z1, 2.6, { piece: 'mat', biais: 0.4, ton: 'hi', pas: 2, dessus: ln(k.lineOnTop([-172, Y], [-142, Y], tour.z1 + 2.6, P), 'faint') });
        b.barre('paratonnerre', [-168, Y, tour.z1 + 2.6], [-168, Y, tour.z1 + 15], 0.5, { piece: 'mat', biais: 0.5, ton: 'mid' });
        b.boule('paratonnerre.boule', [-168, Y, tour.z1 + 15.8], 0.9, { piece: 'mat', biais: 0.6, ton: 'hi' });
        b.barre('potence.cable', [-144, Y, tour.z1 - 6], [-144, Y, tour.z1], 0.28, { piece: 'mat', ton: 'mid' });
        b.rond('potence.crochet', -144, Y, 1.1, tour.z1 - 8.4, 2.4, { piece: 'mat', ton: 'hi', pas: 16 });

        // --- Réservoir d'ergols
        const c = [-82, -62, 17];
        [[-88, -68], [-76, -68], [-88, -56], [-76, -56]].forEach(([x, y], i) => {
            b.rond('cuve.patin' + i, x, y, 1.8, 0, 0.8, { ton: 'mid', pas: 16 });
            b.barre('cuve.pied' + i, [x, y, 0.8], [x, y, 13.2], 0.7, { ton: 'mid', biais: 0.1 });
        });
        const Fc = FZ(...c);
        b.boule('cuve', c, 10, { ton: 'hi', biais: 1, dedans: ln([-3.4, 0, 3.4].map(s => G.arcOf(Fc, s, Math.sqrt(100 - s * s), P, { slope: -s / Math.sqrt(100 - s * s) })).join(''), 'lo') });
        b.rond('cuve.vanne', c[0], c[1], 1.8, 26.8, 3, { ton: 'mid', pas: 18, biais: 1, dessus: ln(k.knurl(c[0], c[1], 1.8, 26.8, 29.8, 14, P), 'lo') });
        b.tuyau('conduite', [[-82, -52, 17], [-82, -32, 17], [-82, -32, 5], [-102, -32, 5]], 1.3, { coude: 4 });
        b.tourne('conduite.bride', FX(-102, -32, 5), [[0, 2.6], [1.4, 2.6]], { ton: 'hi', biais: 0.4 });

        // --- Étages. L'ordre de création est l'ordre de peinture, du bas vers le haut
        const chariots = {};
        let n = 0;
        const base = G.dot3([X, Y, (4 + haut) / 2], V);
        const cleSuivante = () => base + (n++) * 0.02;
        const corps = (o, nom, piece, profil, ton, lit, dedans, dessus) => b.poser({
            nom, piece, at: [X, Y, B + (profil[0][0] + profil[profil.length - 1][0]) / 2], cle: cleSuivante(),
            svg: `<g class="${lit ? 'utile' : 'fuselage'}">${k.solidSvg(G.solidOf(profil, F, P, o || {}), { tone: ton, crease: 'lo', lit, inner: dedans })}${dessus || ''}</g>`,
            formes: A => [A.solid(F, profil, { name: nom })]
        });
        const moteurs = (nom, piece, z, r, nb, ecart, longueur) => {
            const places = nb === 1 ? [[0, 0]] : nb === 2 ? [[-ecart, 0], [ecart, 0]] : [[0, 0], ...Array.from({ length: Math.min(nb - 1, 8) }, (_, i) => [ecart * Math.cos(i * 2 * Math.PI / Math.min(nb - 1, 8) + 0.78), ecart * Math.sin(i * 2 * Math.PI / Math.min(nb - 1, 8) + 0.78)])];
            places.sort((p, q) => p[0] * V[0] + p[1] * V[1] - q[0] * V[0] - q[1] * V[1]);
            const profils = [[-longueur, r], [-longueur * 0.65, r * 0.86, 1], [-longueur * 0.3, r * 0.55, 1], [0, r * 0.34, 1]];
            b.poser({
                nom, piece, at: [X, Y, B + z - longueur / 2], cle: cleSuivante(),
                svg: places.map(p => {
                    const Fm = FZ(X + p[0], Y + p[1], B + z);
                    return k.solidSvg(G.solidOf(profils, Fm, P), { tone: 'mid', crease: 'none', inner: ln(G.arcOf(Fm, -longueur * 0.8, r * 0.93, P), 'faint') });
                }).join(''),
                formes: A => places.map(p => A.solid(FZ(X + p[0], Y + p[1], B + z), profils, { name: nom }))
            });
        };

        b.vivant('flamme1', [X, Y, B], e => {
            const z = B + e.envol * ENVOL - 5;
            return Atelier.flamme(FZ(X, Y, z), z, Math.max(PONT + 1, z - 46), R * 0.9, e.flamme1);
        });
        b.items[b.items.length - 1].cle = cleSuivante();
        const nM = S.moteurs, rM = nM === 1 ? 1.05 * E : nM === 2 ? 0.62 * E : nM === 5 ? 1.75 * E : 0.42 * E;
        moteurs('moteurs1', 's1', 0, rM, nM, nM === 5 ? 3.3 * E : nM === 9 ? 1.25 * E : 0.75 * E, nM === 5 ? 7 : 5);

        // Propulseurs d'appoint placés derrière l'axe
        const boosters = i => {
            const Bo = S.boosters, d = dirBooster(Bo.n, i), ecart = (S.rayon + Bo.r + 0.12) * E;
            const bx = X + d[0] * ecart, by = Y + d[1] * ecart, Fb = FZ(bx, by, B), r = Bo.r * E, h = Bo.h * E;
            const profil = [[0, r], [h - r * 2.6, r], [h - r * 1.2, r * 0.62], [h, 0.12]];
            const tuy = [[-4, r * 0.72], [-1.5, r * 0.5, 1], [0, r * 0.42, 1]];
            b.poser({
                nom: 'booster' + i, piece: 'b' + (d[0] < 0 ? 'G' : 'D'), at: [bx, by, B + h / 2], cle: cleSuivante(),
                svg: k.solidSvg(G.solidOf(tuy, Fb, P), { tone: 'mid', crease: 'none' }) +
                    '<g class="fuselage">' + k.solidSvg(G.solidOf(profil, Fb, P), { tone: 'hi', crease: 'lo', inner: Atelier.arcs(Fb, [h * 0.04, h * 0.27, h * 0.5, h * 0.73], r, 'lo') + Atelier.tourPeinte(Fb, h * 0.76, h * 0.8, r) }) + '</g>',
                formes: A => [A.solid(Fb, tuy, { name: 'booster' + i }), A.solid(Fb, profil, { name: 'booster' + i })]
            });
        };
        const rangs = S.boosters ? Array.from({ length: S.boosters.n }, (_, i) => i).sort((p, q) => {
            const a = dirBooster(S.boosters.n, p), c2 = dirBooster(S.boosters.n, q);
            return a[0] * V[0] + a[1] * V[1] - c2[0] * V[0] - c2[1] * V[1];
        }) : [];
        const derriere = rangs.filter(i => { const d = dirBooster(S.boosters.n, i); return d[0] * V[0] + d[1] * V[1] < 0; });
        derriere.forEach(boosters);

        const poserMoteurs = (e, i) => {
            if (e.tuyere) moteurs('moteurs.' + e.piece, e.piece, e.de * E, e.tuyere * E, e.tuyeres || 1, 2.6 * E, 3.4 * E * (e.r > 3 ? 1 : 0.8));
        };
        S.etages.forEach((e, i) => {
            const suivant = S.etages[i + 1];
            if (suivant) {
                if (i === 0) {
                    b.vivant('flamme2', [X, Y, B], et => {
                        const z = B + suivant.de * E + (et.dec.s2 ? et.dec.s2[2] : 0) - 3.4;
                        return Atelier.flamme(FZ(X, Y, z), z, z - 18, suivant.r * E * 0.45, et.flamme2);
                    });
                    b.items[b.items.length - 1].cle = cleSuivante();
                }
                poserMoteurs(suivant, i + 1);
            }
            const sc = l => (l || []).map(p => [p[0] * E, Math.max(0.05, p[1] * E), ...(p[2] ? [1] : [])]);
            const profil = [[e.de * E, e.r * E], ...(e.suite ? (e.suite[0][0] === e.a ? sc(e.suite) : [[e.a * E, e.r * E], ...sc(e.suite)]) : [[e.a * E, e.r * E]])];
            let dedans = (e.noir || []).map(z => Atelier.tourPeinte(F, z[0] * E, z[1] * E, e.r * E)).join('') +
                (e.noirHaut || []).map(z => Atelier.tourPeinte(F, z[0] * E, z[1] * E, z[2] * E)).join('');
            // Damier noir et blanc de Saturn V : un quart de tour sur deux
            (e.damier || []).forEach((z, j) => {
                for (let q = -1; q < 5; q++) {
                    const a = q * Math.PI / 2 + j * Math.PI / 4 - 0.4;
                    dedans += Atelier.peinture(F, z[0] * E, z[1] * E, e.r * E, a, a + Math.PI / 4);
                }
            });
            dedans += Atelier.arcs(F, (e.arcs || []).map(z => z * E), e.r * E, 'lo');
            dedans += (e.arcsHaut || []).map(z => ln(G.arcOf(F, z[0] * E, z[1] * E, P), 'lo')).join('');
            if (e.cannele) dedans += Atelier.cannelures(F, e.cannele[0] * E, e.cannele[1] * E, e.r * E, Math.round(e.r * 22));
            let dessus = '';
            if (e.hublots) dessus = [0.45, 0.85, 1.25, 1.65].map(a => { const p = Atelier.at(G.pointOf(F, e.hublots * E, 1.78 * E, a)); return `<circle class="hublot" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r=".7"/>`; }).join('');
            if (e.jambes) [0.3, 1.7].forEach(a => { dessus += Atelier.peinture(F, 1 * E, 11 * E, e.r * E * 1.02, a - 0.28, a + 0.28, 'patte'); });
            corps(null, 'corps.' + e.piece, e.piece, profil, e.ton || 'hi', !!e.lit, dedans, dessus);
            if (e.ailerons) [0.32, 1.88].forEach((a, j) => {
                const Fa = G.frameOf(G.pointOf(F, 0, e.r * E, a), G.tangentOf(F, a), G.radialOf(F, a), [0, 0, 1]);
                const poly = [[0, 0], [4.6, 0], [4.6, 2.4], [0, 9]];
                b.poser({ nom: 'aileron' + j, piece: 's1', at: G.pointOf(F, 4, e.r * E + 2, a), cle: cleSuivante(), svg: '<g class="fuselage">' + k.solidSvg(G.prismOf(Fa, poly, -0.35, 0.35, P), { tone: 'hi' }) + '</g>', formes: A => [A.prism(Fa, poly, -0.35, 0.35, { name: 'aileron' + j })] });
            });
            if (i === 0) rangs.filter(j => !derriere.includes(j)).forEach(boosters);

            // Bras : chariot sur le rail et mâchoire contre l'étage
            const z = B + (e.piece === 'cu' && S.etages.some(x => x.piece === 'coiffe') ? e.de + 0.6 : e.de + Math.min(3.2, (e.a - e.de) * 0.35)) * E + (e.piece === 's1' ? (S.boosters ? S.boosters.h * E * 0.55 : 30) : e.piece === 'coiffe' ? 6 * E : 0);
            const yb = Y - 0.5 * R, peau = X - Math.sqrt(Math.max(0, Math.pow(e.r * E, 2) - Math.pow(0.5 * R, 2)));
            chariots[e.piece] = z;
            const cachee = e.piece === 'cu' && S.etages.some(x => x.piece === 'coiffe');
            b.dalle('chariot.' + e.piece, { x: -158.8, y: Y - 4, w: 6, d: 8, r: 0.8 }, z - 2.6, 5.2, {
                piece: e.piece, ton: 'mid', pas: 2, bord: 0.3, biais: 1.2,
                dessus: pts([[-157.4, Y - 2.6, z + 2.6], [-154.4, Y - 2.6, z + 2.6], [-157.4, Y + 2.6, z + 2.6], [-154.4, Y + 2.6, z + 2.6]], 0.45)
            });
            const bout = cachee ? X - S.etages.find(x => x.piece === 'coiffe').r * E - 1 : peau - 1.4;
            b.dalle('bras.' + e.piece, { x: -152.8, y: yb - 0.9, w: bout + 152.8, d: 1.8, r: 0 }, z - 1, 2, { piece: e.piece, ton: 'mid', pas: 1, arete: 'lo', biais: 1.6 });
            if (!cachee) b.dalle('machoire.' + e.piece, { x: bout, y: yb - 1.9, w: 1.4, d: 3.8, r: 0 }, z - 2, 4, { piece: e.piece, ton: 'hi', pas: 1, biais: 1.8 });
        });
        RAILS[cle] = { sommet: tour.z1, chariots };
        return { plan: S, haut, R };
    }

    // Sommet de tour et hauteur de chaque chariot, pour sortir le mât juste assez
    const RAILS = {};

    // Positions des pièces pendant le vol. v : { envol, booster, s1, ecart, coiffe } de 0 à 1
    function positions(cle, v) {
        const S = PLANS[cle], L = ENVOL * v.envol, d = {};
        const ordre = S.etages.map(e => e.piece);
        ordre.forEach((p, i) => { d[p] = [0, 0, L + (i > 0 ? (i * 17 - 5) * v.ecart : 0)]; });
        d.s1 = [0, 0, L * (1 - v.s1)];
        if (d.coiffe) d.coiffe[2] += (S.hauteur - S.etages[S.etages.length - 1].de) * E * 0.8 * v.coiffe;
        if (S.boosters) {
            const q = S.boosters.n === 2 ? 2.42 : 2.42, k1 = Math.min(1, v.booster * 1.6);
            const z = (L - 0) * (1 - v.booster) - (B - PONT - 5) * v.booster;
            d.bG = [Math.cos(q) * 10 * k1, Math.sin(q) * 10 * k1, z];
            d.bD = [-Math.cos(q) * 10 * k1, -Math.sin(q) * 10 * k1, z];
        }
        const R = RAILS[cle];
        let haut = 0;
        Object.keys(R.chariots).forEach(p => { haut = Math.max(haut, R.chariots[p] + d[p][2] + 14 - R.sommet); });
        d.mat = [0, 0, haut];
        d.sommet = R.sommet + haut + 17;
        return d;
    }

    return { PLANS, construire, positions, X, Y, B, E, ENVOL };
})();
