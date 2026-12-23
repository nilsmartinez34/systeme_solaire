// ============================================================================
// MISSIONS : cinq vols réels, chacun joué par une maquette mécanique.
// La frise du bas est le seul moteur : chaque instant T donne un état complet.
// ============================================================================
const Missions = (() => {
    const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const $ = id => document.getElementById(id);
    const borne = v => Math.max(0, Math.min(1, v));
    const doux = v => { v = borne(v); return v * v * (3 - 2 * v); };
    const entre = (a, b, v) => a + (b - a) * v;
    const nb = (v, d) => v.toLocaleString('fr-FR', { maximumFractionDigits: d || 0, minimumFractionDigits: d || 0 });
    const rond = (v, pas) => nb(Math.round(v / pas) * pas);
    const chrono = s => {
        const j = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60;
        if (s < 3600) return `T + ${m} min ${String(Math.floor(s % 60)).padStart(2, '0')} s`;
        return j ? `T + ${j} j ${h} h` : `T + ${h} h ${String(m).padStart(2, '0')}`;
    };
    const dateDe = jour => new Date(J2000_MS + jour * MS_PER_DAY).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

    // Échantillon interpolé d'une trajectoire calculée
    const lire = (vol, v, champ) => {
        const f = borne(v) * (vol.length - 1), i = Math.min(vol.length - 2, Math.floor(f));
        return entre(vol[i][champ], vol[i + 1][champ], f - i);
    };
    let longueurMars;
    function parcouruMars(vol, v) {
        if (!longueurMars) {
            longueurMars = [0];
            for (let i = 1; i < vol.length; i++) longueurMars.push(longueurMars[i - 1] + Math.hypot(vol[i].x - vol[i - 1].x, vol[i].y - vol[i - 1].y, vol[i].z - vol[i - 1].z));
        }
        const f = borne(v) * (vol.length - 1), i = Math.min(vol.length - 2, Math.floor(f));
        return entre(longueurMars[i], longueurMars[i + 1], f - i) * AU_MILLION_KM;
    }
    const lumiere = ua => { const m = ua * 8.3168; return m < 60 ? `${nb(m)} min` : `${Math.floor(m / 60)} h ${String(Math.round(m % 60)).padStart(2, '0')}`; };

    // Montée : valeurs d'ordre de grandeur, toujours annoncées « env. »
    const montee = (duree, km, kmh) => p => [
        ['Chronomètre', chrono(duree * Math.pow(p, 0.8))], ['Altitude', `env. ${nb(km * p * p)} km`], ['Vitesse', `env. ${rond(kmh * p, 100)} km/h`]
    ];

    // ------------------------------------------------------------- Scénarios
    // vue : fusee, plateau, arrivee, detail ou ensemble. f(phase, a, b) : avancement adouci
    const FILMS = [
        {
            cle: 'iss', nom: 'Rejoindre la Station spatiale', court: 'Station spatiale', date: '30 mai 2020', teinte: '#8cc4ff',
            resume: 'Falcon 9 emmène deux astronautes vers une cible qui file à 27 600 km/h.',
            phases: [
                { id: 'pas', nom: 'Pas de tir', d: 5, vue: 'fusee', titre: 'Deux astronautes au sommet', texte: "Bob Behnken et Doug Hurley attendent dans la capsule Crew Dragon, à Cap Canaveral. C'est le premier vol habité lancé depuis les États-Unis depuis 2011.", mesures: () => [['Décollage', '30 mai 2020, 19 h 22 UTC'], ['Lanceur', 'Falcon 9, 65 m avec Dragon']] },
                { id: 'decollage', nom: 'Décollage', d: 7, vue: 'fusee', titre: 'Neuf moteurs, deux minutes et demie', texte: "Le premier étage fait le plus dur : traverser l'air dense. Il brûle du kérosène et de l'oxygène liquide.", mesures: montee(153, 80, 7000) },
                { id: 'separation', nom: 'Séparation', d: 8, vue: 'fusee', titre: "Le premier étage revient", texte: "Vidé, il se détache et redescend se poser sur une barge en mer. Le second étage allume son moteur unique et continue jusqu'à l'orbite.", mesures: p => [['Chronomètre', chrono(entre(155, 720, p))], ['Altitude', `env. ${rond(entre(80, 200, Math.sqrt(p)), 5)} km`], ['Vitesse', `env. ${rond(entre(7000, 27000, p), 100)} km/h`]] },
                { id: 'trajet', nom: 'Poursuite', d: 12, vue: 'plateau', titre: 'Plus bas, donc plus vite', texte: "Dragon vole sur une orbite plus basse que la Station : il tourne plus vite et la rattrape. En remontant peu à peu, il arrive juste à côté d'elle. Les altitudes sont exagérées sur la maquette.", mesures: p => [['Chronomètre', chrono(entre(720, 65000, p))], ['Altitude', `env. ${rond(entre(200, 420, p), 10)} km`], ['Tour de Terre', 'env. 90 min']] },
                { id: 'arrivee', nom: 'Amarrage', d: 9, vue: 'arrivee', vue2: 'detail', titre: 'Contact à quelques centimètres par seconde', texte: "La capsule s'aligne seule sur le port avant du module Harmony. Les deux engins filent ensemble à 27 600 km/h, mais l'un par rapport à l'autre, ils bougent à peine.", mesures: p => [['Distance au port', p > 0.8 ? 'Contact' : `${rond(200 * Math.pow(1 - p / 0.8, 1.6), 1)} m`], ['Amarrage', '31 mai 2020, 14 h 16 UTC']] }
            ],
            etat: f => ({ arrivee: f('arrivee', 0.05, 0.8) }),
            fin: ['Amarrés', "Le voyage a duré un peu moins de 19 heures. L'équipage est resté environ deux mois à bord avant de rentrer se poser en mer."]
        },
        {
            cle: 'geo', nom: 'Immobile au-dessus de l\u2019équateur', court: 'Satellite géostationnaire', date: 'Vol type d\u2019Ariane 5', teinte: '#74e3c4',
            resume: 'À 35 786 km, un satellite tourne au même rythme que la Terre et semble suspendu.',
            phases: [
                { id: 'pas', nom: 'Pas de tir', d: 5, vue: 'fusee', titre: 'Kourou, tout près de l\u2019équateur', texte: "Là où le sol tourne le plus vite, la Terre donne un élan gratuit d'environ 1 670 km/h. Ce scénario décrit un vol type, pas un lancement précis.", mesures: () => [['Lanceur', 'Ariane 5, env. 52 m'], ['Poids au décollage', 'env. 780 tonnes']] },
                { id: 'decollage', nom: 'Décollage', d: 7, vue: 'fusee', titre: 'Les boosters font presque tout', texte: "Les deux propulseurs à poudre fournissent environ 90 % de la poussée au décollage. Le moteur Vulcain, au centre, brûle de l'hydrogène.", mesures: montee(140, 65, 7000) },
                { id: 'separation', nom: 'Séparation', d: 8, vue: 'fusee', titre: 'Les étages tombent un à un', texte: "Les boosters d'abord, puis la coiffe dès que l'air est assez rare, enfin l'étage principal. Il ne reste que l'étage supérieur et son satellite.", mesures: p => [['Chronomètre', chrono(entre(142, 1500, p))], ['Vitesse', `env. ${rond(entre(7000, 35000, p), 100)} km/h`]] },
                { id: 'trajet', nom: 'Transfert', d: 13, vue: 'plateau', titre: 'Une ellipse, puis un cercle', texte: "Le satellite part vite et bas, puis ralentit en montant, comme une balle lancée en l'air. Là-haut, il allume son moteur pour rendre l'orbite ronde. La maquette est à l'échelle ; en vrai, il faut plusieurs allumages et quelques jours.", mesures: (p, e) => { const m = 398600.44, r = Math.hypot(...e.lieu) / 8 * 6371, a = (6621 + 42164) / 2, cercle = p > 150 / 210; return [['Altitude', `${rond(r - 6371, 100)} km`], ['Vitesse', `${rond((cercle ? Math.sqrt(m / 42164) : Math.sqrt(m * (2 / r - 1 / a))) * 3600, 100)} km/h`], ['Orbite', cercle ? 'Circulaire, 23 h 56 min' : 'Elliptique']]; } },
                { id: 'arrivee', nom: 'Déploiement', d: 9, vue: 'arrivee', titre: 'Les ailes s\u2019ouvrent', texte: "Pliés pour tenir sous la coiffe, les panneaux solaires se déroulent de chaque côté. Vu du sol, le satellite ne bougera plus : une parabole fixe suffit pour le capter.", mesures: p => [['Panneaux', `${nb(100 * doux(p / 0.75))} % ouverts`], ['Altitude', '35 786 km'], ['Trajet du signal', 'env. 0,12 s']] }
            ],
            etat: f => ({ deploie: f('arrivee', 0.08, 0.75) }),
            fin: ['À poste', "Trois satellites comme celui-ci suffisent presque à couvrir la planète, pôles exceptés. Télévision, météo et télécommunications en dépendent."]
        },
        {
            cle: 'apollo', nom: 'Marcher sur la Lune', court: 'Apollo 11', date: '16 juillet 1969', teinte: '#e9e4d4',
            resume: 'Saturn V, 110 mètres de haut, pour déposer deux hommes et les ramener.',
            phases: [
                { id: 'pas', nom: 'Pas de tir', d: 5, vue: 'fusee', titre: 'La plus grande de la série', texte: "Armstrong, Aldrin et Collins sont assis à plus de 100 mètres du sol, au sommet de la Saturn V. Les cinq fusées de cette page sont dessinées à la même échelle.", mesures: () => [['Décollage', '16 juillet 1969, 13 h 32 UTC'], ['Lanceur', 'Saturn V, 110,6 m']] },
                { id: 'decollage', nom: 'Décollage', d: 7, vue: 'fusee', titre: 'Treize tonnes de carburant par seconde', texte: "Les cinq moteurs F-1 vident le premier étage en un peu plus de deux minutes et demie. L'ordre de grandeur est d'environ 13 tonnes d'ergols chaque seconde.", mesures: montee(161, 67, 9900) },
                { id: 'separation', nom: 'Séparation', d: 8, vue: 'fusee', titre: 'Trois étages, trois élans', texte: "Chaque étage vide est abandonné pour ne plus avoir à le pousser. Le troisième s'allume deux fois : pour atteindre l'orbite, puis pour partir vers la Lune.", mesures: p => [['Chronomètre', chrono(entre(162, 709, p))], ['Altitude', `env. ${rond(entre(67, 190, Math.sqrt(p)), 5)} km`], ['Vitesse', `env. ${rond(entre(9900, 28000, p), 100)} km/h`]] },
                { id: 'trajet', nom: 'Vers la Lune', d: 13, vue: 'plateau', titre: 'Trois jours de chute libre', texte: "Après un tour et demi de la Terre, une seule poussée suffit. Le vaisseau ralentit jusqu'à ce que la Lune l'attire à son tour, puis freine pour se mettre en orbite. Distances resserrées sur la maquette.", mesures: p => { const i = p * 220, t = i < 60 ? entre(709, 9840, i / 60) : i < 150 ? entre(9840, 273000, (i - 60) / 90) : entre(273000, 361000, (i - 150) / 70); return [['Chronomètre', chrono(t)], ['Étape', i < 60 ? 'Orbite terrestre' : i < 150 ? 'Transfert' : 'Orbite lunaire'], ['Distance Terre-Lune', 'env. 384 000 km en moyenne']]; } },
                { id: 'arrivee', nom: 'Alunissage', d: 11, vue: 'arrivee', vue2: 'detail', titre: '« Eagle » se pose', texte: "Armstrong prend les commandes pour éviter un champ de rochers et se pose avec moins d'une minute de carburant. Le module Eagle descend ici le long d'une colonne de guidage.", mesures: p => [['Altitude', p > 0.68 ? 'Posé' : `env. ${rond(150 * Math.pow(1 - p / 0.68, 1.5), 1)} m`], ['Alunissage', '20 juillet 1969, 20 h 17 UTC']] }
            ],
            etat: f => ({ descente: f('arrivee', 0.03, 0.68), moteur: f('arrivee', 0, 0.05) * (1 - f('arrivee', 0.67, 0.72)), drapeau: f('arrivee', 0.8, 0.94) }),
            fin: ['La mer de la Tranquillité', "Armstrong et Aldrin ont marché environ deux heures et demie et rapporté 21,5 kg de roches. Les trois hommes sont rentrés le 24 juillet 1969."]
        },
        {
            cle: 'mars', nom: 'Poser une voiture sur Mars', court: 'Perseverance', date: '30 juillet 2020', teinte: '#ff9a6b',
            resume: 'Sept mois de voyage, sept minutes de descente, une grue volante au bout.',
            phases: [
                { id: 'pas', nom: 'Pas de tir', d: 5, vue: 'fusee', titre: 'Une fenêtre tous les 26 mois', texte: "Mars et la Terre ne sont bien placées qu'environ tous les 26 mois. Le rover, d'à peu près une tonne, est plié sous la coiffe de l'Atlas V.", mesures: () => [['Décollage', '30 juillet 2020, 11 h 50 UTC'], ['Lanceur', 'Atlas V 541, env. 58 m']] },
                { id: 'decollage', nom: 'Décollage', d: 7, vue: 'fusee', titre: 'Quatre boosters en renfort', texte: "Le nom 541 décrit la fusée : coiffe de 5 mètres, 4 propulseurs d'appoint, 1 moteur sur l'étage supérieur.", mesures: montee(110, 45, 6000) },
                { id: 'separation', nom: 'Séparation', d: 8, vue: 'fusee', titre: 'Quitter la Terre pour de bon', texte: "Boosters, coiffe, premier étage : tout ce qui ne sert plus tombe. L'étage Centaur donne la dernière poussée, assez forte pour échapper à la Terre.", mesures: p => [['Chronomètre', chrono(entre(112, 3450, p))], ['Vitesse', `env. ${rond(entre(6000, 39600, p), 100)} km/h`]] },
                { id: 'trajet', nom: 'Croisière', d: 13, vue: 'plateau', titre: 'Viser là où Mars sera', texte: "La trajectoire est calculée avec les vraies positions des deux planètes. Au départ, Mars est loin de son point d'arrivée : on vise l'endroit où elle se trouvera sept mois plus tard.", mesures: (p, e, m) => [['Date', dateDe(lire(m.vol, p, 'jour'))], ['Distance parcourue', `${rond(parcouruMars(m.vol, p), 1)} millions de km`], ['Vitesse autour du Soleil', `${rond(lire(m.vol, p, 'v') * 3600, 100)} km/h`]] },
                { id: 'arrivee', nom: 'Atterrissage', d: 13, vue: 'arrivee', vue2: 'detail', titre: 'La grue volante', texte: "À une vingtaine de mètres du sol, l'étage de descente fait du surplace sur ses rétrofusées et descend le rover au bout de câbles. Puis il coupe les liens et part s'écraser plus loin.", mesures: p => [['Altitude du rover', p > 0.66 ? 'Au sol' : `env. ${rond(p < 0.36 ? entre(60, 14, p / 0.36) : entre(14, 0, (p - 0.36) / 0.3), 1)} m`], ['Atterrissage', '18 février 2021, 20 h 55 UTC']] }
            ],
            etat: f => {
                const grue = 66 * (1 - f('arrivee', 0, 0.36)) + 66 * f('arrivee', 0.74, 0.98);
                const rover = 66 * (1 - f('arrivee', 0, 0.36)) + 33 * (1 - f('arrivee', 0.36, 0.66));
                return { grueZ: grue, roverZ: rover, cable: 1 - f('arrivee', 0.67, 0.73), retro: f('arrivee', 0, 0.04) * (1 - f('arrivee', 0.95, 1)) };
            },
            fin: ['Perseverance roule sur Mars', "Le rover explore le cratère Jezero, un ancien lac. Il transportait aussi Ingenuity, le premier hélicoptère à voler sur une autre planète."]
        },
        {
            cle: 'voyager', nom: 'Le grand tour', court: 'Voyager 2', date: '20 août 1977', teinte: '#a9b4ff',
            resume: 'Quatre planètes géantes en douze ans, puis l\u2019espace entre les étoiles.',
            phases: [
                { id: 'pas', nom: 'Pas de tir', d: 5, vue: 'fusee', titre: 'Un alignement rare', texte: "À la fin des années 1970, les quatre géantes sont placées de façon à pouvoir être visitées d'un seul trait. Cela n'arrive qu'environ tous les 175 ans.", mesures: () => [['Décollage', '20 août 1977, 14 h 29 UTC'], ['Lanceur', 'Titan IIIE Centaur, env. 49 m']] },
                { id: 'decollage', nom: 'Décollage', d: 6, vue: 'fusee', titre: 'Voyager 2 part en premier', texte: "Elle décolle seize jours avant Voyager 1, qui prendra un chemin plus court et arrivera la première à Jupiter.", mesures: montee(120, 45, 5500) },
                { id: 'separation', nom: 'Séparation', d: 7, vue: 'fusee', titre: 'Un étage de plus que prévu', texte: "La Titan est coiffée d'un étage Centaur, puis d'un petit moteur à poudre fixé à la sonde. Il faut tout cela pour atteindre Jupiter.", mesures: p => [['Chronomètre', chrono(entre(122, 3600, p))], ['Vitesse', `env. ${rond(entre(5500, 52000, p), 1000)} km/h`]] },
                { id: 'jupiter', nom: 'Jupiter', d: 6, vue: 'plateau', leg: 0, titre: 'Jupiter, juillet 1979', texte: "La sonde passe derrière la géante et repart plus vite qu'elle n'est arrivée. C'est l'assistance gravitationnelle : la planète lui cède un peu de son élan.", passage: 'env. 570 000 km des nuages' },
                { id: 'saturne', nom: 'Saturne', d: 6, vue: 'plateau', leg: 1, titre: 'Saturne, août 1981', texte: "Au milieu des anneaux et des lunes glacées, la plateforme des caméras se bloque un moment. Les équipes au sol la débloqueront pour la suite.", passage: 'env. 101 000 km des nuages' },
                { id: 'uranus', nom: 'Uranus', d: 6, vue: 'plateau', leg: 2, titre: 'Uranus, janvier 1986', texte: "Voyager 2 découvre dix lunes et un champ magnétique très incliné. Aucune autre sonde n'est revenue voir la planète depuis.", passage: 'env. 81 500 km des nuages' },
                { id: 'neptune', nom: 'Neptune', d: 6, vue: 'plateau', leg: 3, titre: 'Neptune, août 1989', texte: "Dernière planète, survolée de très près. Après elle, plus de rendez-vous : la trajectoire sort du plan des planètes, vers le sud.", passage: 'env. 4 950 km des nuages' },
                { id: 'arrivee', nom: 'Au-delà', d: 10, vue: 'arrivee', titre: 'Une bouteille à la mer', texte: "La perche du magnétomètre mesure 13 mètres. Sur le flanc, un disque de cuivre doré porte des sons et des images de la Terre, pour qui le trouverait.", mesures: () => [['Sortie de l\u2019héliosphère', '5 novembre 2018'], ['Distance ce jour-là', 'env. 119 UA'], ['Alimentation', '3 générateurs au plutonium']] }
            ],
            etat: f => ({ perche: f('arrivee', 0.06, 0.72) }),
            fin: ['Toujours en route', "Voyager 2 s'éloigne d'environ 15 km chaque seconde. Il lui faudra des dizaines de milliers d'années pour passer dans les parages d'une autre étoile."]
        }
    ];

    FILMS.forEach(F => {
        F.total = 0;
        F.phases.forEach(p => {
            p.t0 = F.total;
            F.total += p.d;
            if (p.leg !== undefined) p.mesures = (v, e, m) => {
                const q = (p.leg + v) / 4, r = lire(m.vol, q, 'r');
                return [['Date', dateDe(lire(m.vol, q, 'jour'))], ['Distance au Soleil', `${rond(r * AU_MILLION_KM, r > 5 ? 10 : 1)} millions de km`], ['Un message met', lumiere(r)], ['Passage', p.passage]];
            };
        });
    });

    // ------------------------------------------------------ État à l'instant T
    function etat(F, m, T) {
        const phase = {};
        F.phases.forEach(p => { phase[p.id] = p; });
        const brut = (id, a, b) => { const p = phase[id]; return borne(((T - p.t0) / p.d - a) / (b - a)); };
        const f = (id, a, b) => doux(brut(id, a, b));
        let trajet = 0;
        const legs = F.phases.filter(p => p.leg !== undefined);
        if (legs.length) legs.forEach(p => { trajet += brut(p.id, 0.04, 0.88) / legs.length; });
        else trajet = brut('trajet', 0.03, 0.97);
        const allume = f('decollage', 0.02, 0.14), coupe = f('separation', 0.02, 0.12);
        return Object.assign({
            global: borne(T / F.total), trajet, trajetBrut: trajet,
            envol: Math.pow(brut('decollage', 0.18, 1), 1.7), flamme1: allume * (1 - coupe),
            flamme2: f('separation', 0.52, 0.62) * (1 - f('separation', 0.92, 1)),
            fusee: { envol: Math.pow(brut('decollage', 0.18, 1), 1.7), booster: f('separation', 0.02, 0.4), s1: f('separation', 0.3, 0.85), ecart: f('separation', 0.24, 0.62), coiffe: f('separation', 0.4, 0.72) },
            lieu: m.lieu(trajet)
        }, F.etat(f));
    }

    // ------------------------------------------------- Figure vivante dans le DOM
    let svg, figure, noeuds, ordre;
    function monter(F) {
        const m = Machines.machine(F.cle);
        svg.innerHTML = '';
        noeuds = m.items.map(it => {
            const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
            g.innerHTML = it.vivant ? '' : it.svg;
            const x = it.at[0];
            if (it.matiere) g.setAttribute('class', it.matiere);
            g.dataset.zone = (it.rang !== undefined && it.rang < -4) || it.piece === 'curseur' ? '' : x < -70 ? 'fusee' : x < 72 ? 'plateau' : 'arrivee';
            return { it, g, dec: '', lus: null, cle: 0 };
        });
        ordre = [];
        figure = m;
        return m;
    }

    // Un élément « vivant » n'est redessiné que si une valeur qu'il a lue a changé
    function redessiner(n, e) {
        if (n.lus) {
            let pareil = true;
            for (const c in n.lus) if (n.lus[c] !== (typeof e[c] === 'object' ? JSON.stringify(e[c]) : e[c])) { pareil = false; break; }
            if (pareil) return;
        }
        const lus = {};
        const html = n.it.vivant(new Proxy(e, { get(o, c) { lus[c] = typeof o[c] === 'object' ? JSON.stringify(o[c]) : o[c]; return o[c]; } }));
        n.lus = lus;
        if (html !== n.html) { n.g.innerHTML = html; n.html = html; }
    }

    function peindre(e) {
        const d = Machines.pieces(figure, e);
        noeuds.forEach(n => {
            const v = d[n.it.piece];
            if (v) {
                const t = Iso.translateAlong(Atelier.P, v);
                if (t !== n.dec) { n.g.setAttribute('transform', t); n.dec = t; }
            }
            n.cle = Machines.profondeur(n.it, d);
            if (n.it.vivant) redessiner(n, e);
            if (n.it.opacite) n.g.style.opacity = e[n.it.opacite];
        });
        const tri = noeuds.slice().sort((a, b) => a.cle - b.cle || a.it.i - b.it.i);
        if (tri.some((n, i) => n !== ordre[i])) {
            let suivant = null;
            for (let i = tri.length - 1; i >= 0; i--) {
                if (tri[i].g.nextSibling !== suivant || !tri[i].g.parentNode) svg.insertBefore(tri[i].g, suivant);
                suivant = tri[i].g;
            }
            ordre = tri;
        }
        return d;
    }

    // ---------------------------------------------------------------- Cadrage
    let cam, zone;
    function mesurerZone() {
        const W = window.innerWidth, H = window.innerHeight, etroit = W < 900;
        zone = etroit
            ? { W, H, x: 8, y: 104, w: W - 16, h: Math.max(180, H * 0.5 - 90) }
            : { W, H, x: W * 0.34, y: 70, w: W * 0.64, h: H - 175 };
    }
    function vers(vb) {
        const s = Math.min(zone.w / vb[2], zone.h / vb[3]);
        return { s, x: vb[0] + vb[2] / 2 - (zone.x + zone.w / 2) / s, y: vb[1] + vb[3] / 2 - (zone.y + zone.h / 2) / s };
    }
    function viser(F, p, v, d) {
        const ensemble = [20, 0, Atelier.LARGEUR - 40, Atelier.HAUTEUR];
        if (fini) return ensemble;
        if (p.vue === 'fusee') return Atelier.cadre(-178, -42, 0, -98, 14, d.sommet, 8);
        if (p.vue === 'plateau') return Machines.VUE_PLATEAU;
        return p.vue2 && v > 0.5 ? figure[p.vue2] : figure.vue;
    }
    function cadrer(vb, dt) {
        const c = vers(vb);
        if (!cam || reduit || dt === 0) cam = c;
        else {
            const k2 = 1 - Math.exp(-dt * 2.6);
            cam = { s: cam.s * Math.pow(c.s / cam.s, k2), x: entre(cam.x, c.x, k2), y: entre(cam.y, c.y, k2) };
        }
        const t = [cam.x, cam.y, zone.W / cam.s, zone.H / cam.s].map(q => q.toFixed(2)).join(' ');
        if (t !== svg.dataset.v) { svg.setAttribute('viewBox', t); svg.dataset.v = t; }
    }

    // ------------------------------------------------------------ Lecture du film
    let film = null, T = 0, lecture = false, vitesse = 1, fini = false, phaseActive = null, derniereT = -1;

    function ouvrir(i, depart) {
        film = FILMS[i];
        $('missions-choix').hidden = true;
        $('missions-film').hidden = false;
        document.body.style.setProperty('--astre', film.teinte);
        $('missions-film').style.setProperty('--teinte', film.teinte);
        monter(film);
        const frise = $('film-frise');
        frise.innerHTML = film.phases.map(p => `<div class="frise-plan" style="flex:${p.d}"><i><b></b></i><span>${p.nom}</span></div>`).join('');
        cam = null;
        T = depart || 0; phaseActive = null; derniereT = -1;
        mesurerZone();
        terminer(false);
        jouer(!reduit);
        rendre(0);
    }
    function fermer() {
        film = null;
        Son.moteur(0);
        svg.innerHTML = '';
        $('missions-film').hidden = true;
        $('missions-choix').hidden = false;
        document.body.style.removeProperty('--astre');
    }
    function jouer(oui) {
        lecture = oui;
        const b = $('film-lecture');
        b.classList.toggle('en-pause', !oui);
        b.setAttribute('aria-label', oui ? 'Mettre en pause' : 'Lire');
        if (!oui) Son.moteur(0);
    }
    function terminer(oui) {
        fini = oui;
        $('missions-film').classList.toggle('termine', oui);
        $('film-fin').hidden = !oui;
        if (!oui) return;
        Son.moteur(0);
        jouer(false);
        $('film-fin-titre').textContent = film.fin[0];
        $('film-fin-texte').textContent = film.fin[1];
        const s = FILMS[(FILMS.indexOf(film) + 1) % FILMS.length];
        $('film-suivante').textContent = 'Mission suivante : ' + s.court;
    }
    function allerA(t) {
        T = Math.max(0, Math.min(film.total, t));
        if (fini) terminer(false);
        rendre(null);
    }
    const phaseA = t => film.phases.find(p => t < p.t0 + p.d) || film.phases[film.phases.length - 1];

    function rendre(dt) {
        const p = phaseA(T), v = borne((T - p.t0) / p.d);
        let d = rendre.d;
        if (T !== derniereT || !d) {
            const e = etat(film, figure, T);
            d = rendre.d = peindre(e);
            const total = film.total;
            document.querySelectorAll('.frise-plan').forEach((n, i) => {
                const q = film.phases[i];
                n.querySelector('b').style.width = borne((T - q.t0) / q.d) * 100 + '%';
                n.classList.toggle('actif', q === p);
            });
            const mesures = p.mesures(p.leg !== undefined ? borne((v - 0.04) / 0.84) : p.id === 'trajet' ? e.trajet : v, e, figure);
            const html = mesures.map(m => `<div><dt>${m[0]}</dt><dd>${m[1]}</dd></div>`).join('');
            if (html !== rendre.mesures) { $('film-mesures').innerHTML = html; rendre.mesures = html; }
            const frise = $('film-frise');
            frise.setAttribute('aria-valuenow', Math.round(T / total * 100));
            frise.setAttribute('aria-valuetext', p.nom);
            if (lecture) Son.moteur(Math.max(e.flamme1, e.flamme2 * 0.45, (e.moteur || 0) * 0.35, (e.retro || 0) * 0.4));
            derniereT = T;
        }
        if (p !== phaseActive) {
            phaseActive = p;
            $('film-titre').textContent = p.titre;
            $('film-legende').textContent = p.texte;
            const texte = document.querySelector('.film-texte');
            texte.classList.remove('entre'); void texte.offsetWidth; texte.classList.add('entre');
            if (lecture && dt) Son.bip(p.id === 'arrivee');
        }
        cadrer(viser(film, p, v, d), dt === null ? 0.016 : dt);
    }

    // ------------------------------------------------------------------ Écrans
    function affiches() {
        const { P } = Atelier, bas = Iso.iso([Fusees.X, Fusees.Y, 0], P), haut = Iso.iso([Fusees.X, Fusees.Y, 238], P);
        const h = bas[1] - haut[1], vb = [bas[0] - 5, haut[1], 10, h * 1.46].map(v => v.toFixed(1)).join(' ');
        $('affiches').innerHTML = FILMS.map((F, i) => `
            <button class="affiche" data-i="${i}" style="--teinte:${F.teinte}">
                <svg class="iso iso-svg" viewBox="${vb}" preserveAspectRatio="xMidYMin meet" aria-hidden="true"></svg>
                <span class="affiche-texte"><strong>${F.nom}</strong><span class="affiche-date">${F.date}</span><span>${F.resume}</span></span>
            </button>`).join('');
        $('affiches').querySelectorAll('.affiche').forEach((b, i) => b.addEventListener('click', () => { Son.reveiller(); ouvrir(i); }));
    }
    let dessinees = false;
    function dessinerAffiches() {
        if (dessinees) return;
        dessinees = true;
        $('affiches').querySelectorAll('svg').forEach((s, i) => { s.innerHTML = Machines.portrait(FILMS[i].cle); });
    }

    function init() {
        svg = $('film-figure');
        mesurerZone();
        affiches();
        $('film-quitter').addEventListener('click', fermer);
        $('film-lecture').addEventListener('click', () => { if (fini) allerA(0); jouer(!lecture); });
        $('film-revoir').addEventListener('click', () => { allerA(0); jouer(true); });
        $('film-suivante').addEventListener('click', () => ouvrir((FILMS.indexOf(film) + 1) % FILMS.length));
        $('film-vitesse').addEventListener('click', () => { vitesse = vitesse === 1 ? 2 : vitesse === 2 ? 0.5 : 1; $('film-vitesse').textContent = '×' + nb(vitesse, vitesse < 1 ? 1 : 0); });

        const frise = $('film-frise');
        let reprise = false, tire = false;
        const position = ev => {
            // Les segments ont des écarts entre eux : on lit le segment sous le pointeur
            const plans = [...frise.children];
            for (let i = 0; i < plans.length; i++) {
                const r = plans[i].getBoundingClientRect();
                if (ev.clientX < r.right || i === plans.length - 1) return film.phases[i].t0 + borne((ev.clientX - r.left) / r.width) * film.phases[i].d * 0.999;
            }
            return 0;
        };
        frise.addEventListener('pointerdown', ev => { tire = true; reprise = lecture; jouer(false); frise.setPointerCapture(ev.pointerId); allerA(position(ev)); });
        frise.addEventListener('pointermove', ev => { if (tire) allerA(position(ev)); });
        const lacher = () => { if (tire) { tire = false; jouer(reprise); } };
        frise.addEventListener('pointerup', lacher);
        frise.addEventListener('pointercancel', lacher);

        // Toucher une partie de la maquette mène au moment où elle travaille
        svg.addEventListener('click', ev => {
            const g = ev.target.closest('[data-zone]');
            if (!g || !g.dataset.zone || !film) return;
            const p = film.phases.find(q => g.dataset.zone === 'fusee' ? q.id === 'decollage' : q.vue === g.dataset.zone);
            if (p) { allerA(p.t0 + 0.01); jouer(!reduit); }
        });
        window.addEventListener('keydown', ev => {
            if (App.vue !== 'missions' || !film || ev.ctrlKey || ev.metaKey || ev.altKey) return;
            const surBouton = ev.target.closest && ev.target.closest('button');
            if (ev.key === ' ' && !surBouton) { $('film-lecture').click(); ev.preventDefault(); }
            else if (ev.key === 'ArrowRight') { allerA(T + 1); ev.preventDefault(); }
            else if (ev.key === 'ArrowLeft') { allerA(T - 1); ev.preventDefault(); }
            else if (ev.key === 'Home') { allerA(0); ev.preventDefault(); }
            else if (ev.key === 'Escape') fermer();
        });
        window.addEventListener('resize', () => { mesurerZone(); cam = null; if (film) rendre(0); });
    }

    return {
        init, FILMS, ouvrir, allerA, etat, jouer,
        get film() { return film; }, get temps() { return T; }, get noeuds() { return noeuds; },
        entrer() { mesurerZone(); dessinerAffiches(); if (film) document.body.style.setProperty('--astre', film.teinte); },
        quitter() { Son.moteur(0); jouer(false); document.body.style.removeProperty('--astre'); },
        retour() { if (film) fermer(); },
        maj(dt) {
            if (!film) return;
            if (lecture && !fini) {
                T += dt * vitesse;
                if (T >= film.total) { T = film.total; rendre(dt); terminer(true); }
            }
            rendre(dt);
        }
    };
})();
