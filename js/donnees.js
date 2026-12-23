// ============================================================================
// DONNÉES RÉELLES : éléments keplériens J2000 (JPL) + caractéristiques
// a : demi-grand axe (UA) • e : excentricité • inc : inclination (deg)
// L : longitude moyenne J2000 • longPeri : longitude du périgée
// longNode : longitude du nœud ascendant
// ============================================================================
const J2000_MS = Date.UTC(2000, 0, 1, 12, 0, 0);
const MS_PER_DAY = 86400000;
const YEAR_DAYS = 365.256898;
const AU_MILLION_KM = 149.5978707;
const EARTH_DIAMETER = 12742;

const planetsData = [
    {
        id: 'mercure', name: 'Mercure', type: 'Tellurique',
        diameter: 4879,
        a: 0.38709927, e: 0.20563593, inc: 7.00497902,
        L: 252.25032350, longPeri: 77.45779628, longNode: 48.33076593,
        tilt: 0.034, rotationDays: 58.646,
        texture: 'textures/2k_mercury.jpg',
        temp: '-180 à 430 °C', moons: '0',
        desc: "La planète la plus proche du Soleil. Surface fortement cratérisée, températures extrêmes, orbite très excentrique."
    },
    {
        id: 'venus', name: 'Vénus', type: 'Tellurique',
        diameter: 12104,
        a: 0.72333566, e: 0.00677672, inc: 3.39467605,
        L: 181.97909950, longPeri: 131.60246718, longNode: 76.67922059,
        tilt: 177.4, rotationDays: -243.025,
        texture: 'textures/2k_venus_atmosphere.jpg',
        temp: '464 °C', moons: '0',
        desc: "Surnommée l'étoile du berger. Atmosphère toxique de CO2, effet de serre extrême, rotation rétrograde."
    },
    {
        id: 'terre', name: 'Terre', type: 'Tellurique',
        diameter: 12742,
        a: 1.00000261, e: 0.01671123, inc: -0.00001531,
        L: 100.46457166, longPeri: 102.93768193, longNode: 0,
        tilt: 23.44, rotationDays: 0.99727,
        texture: 'textures/2k_earth_daymap.jpg',
        nightTexture: 'textures/2k_earth_nightmap.jpg',
        cloudsTexture: 'textures/earth_clouds.png',
        specularTexture: 'textures/earth_specular.jpg',
        normalTexture: 'textures/earth_normal.jpg',
        temp: '-89 à 58 °C', moons: '1',
        desc: "Notre planète natale. 71 % d'eau, seule planète connue à abriter la vie. Lumières des villes visibles la nuit."
    },
    {
        id: 'mars', name: 'Mars', type: 'Tellurique',
        diameter: 6779,
        a: 1.52371034, e: 0.09339410, inc: 1.84969142,
        L: -4.55343205, longPeri: -23.94362959, longNode: 49.71320984,
        tilt: 25.19, rotationDays: 1.02596,
        texture: 'textures/2k_mars.jpg',
        temp: '-143 à 35 °C', moons: '2',
        desc: "La planète rouge. Plus haut volcan du système solaire (Olympus Mons), vallée Marineris."
    },
    {
        id: 'jupiter', name: 'Jupiter', type: 'Géante gazeuse',
        diameter: 139820,
        a: 5.20288700, e: 0.04838624, inc: 1.30439695,
        L: 34.39704081, longPeri: 14.72847983, longNode: 100.47390909,
        tilt: 3.13, rotationDays: 0.41354,
        texture: 'textures/2k_jupiter.jpg',
        temp: '-110 °C (nuages)', moons: '79+',
        desc: "La plus grande planète. Grande Tache Rouge, ceintures de nuages, champ magnétique puissant."
    },
    {
        id: 'saturne', name: 'Saturne', type: 'Géante gazeuse',
        diameter: 116460,
        a: 9.53667594, e: 0.05386179, inc: 2.48599187,
        L: 49.95424423, longPeri: 92.59887831, longNode: 113.66242448,
        tilt: 26.73, rotationDays: 0.44401,
        texture: 'textures/2k_saturn.jpg',
        temp: '-140 °C', moons: '80+',
        desc: "Célèbre pour ses anneaux spectaculaires de glace et de roche, étendus sur 280 000 km."
    },
    {
        id: 'uranus', name: 'Uranus', type: 'Géante de glace',
        diameter: 50724,
        a: 19.18916464, e: 0.04725744, inc: 0.77263783,
        L: 313.23810451, longPeri: 170.95427630, longNode: 74.01692503,
        tilt: 97.77, rotationDays: -0.71833,
        texture: 'textures/2k_uranus.jpg',
        temp: '-195 °C', moons: '27',
        desc: "Géante de glace qui roule sur son côté (inclinaison de 98°). Atmosphère d'hydrogène et d'hélium."
    },
    {
        id: 'neptune', name: 'Neptune', type: 'Géante de glace',
        diameter: 49244,
        a: 30.06992276, e: 0.00859048, inc: 1.77004347,
        L: -55.12002969, longPeri: 44.96476227, longNode: 131.78422574,
        tilt: 28.32, rotationDays: 0.67125,
        texture: 'textures/2k_neptune.jpg',
        temp: '-200 °C', moons: '14',
        desc: "La planète la plus lointaine. Vents les plus rapides du système solaire (jusqu'à 2 100 km/h)."
    }
];

const moonData = {
    id: 'lune', name: 'Lune', type: 'Satellite naturel',
    diameter: 3474,
    tilt: 6.7, rotationDays: 27.321661,
    temp: '-233 à 123 °C', moons: '—',
    periodOverride: '27,3 jours',
    rotationOverride: '27,3 jours',
    distanceOverride: '384 400 km de la Terre',
    desc: "Satellite naturel de la Terre. Sa gravité provoque les marées et stabilise l'inclinaison terrestre."
};

// ============================================================================
// MÉCANIQUE ORBITALE : résolution de Kepler, positions héliocentriques
// ============================================================================
const deg2rad = d => d * Math.PI / 180;

function orbitalPeriodDays(aAU) {
    return YEAR_DAYS * Math.pow(aAU, 1.5); // 3e loi de Kepler
}

function solveKepler(M, e) {
    M = ((M % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    let E = M + e * Math.sin(M);
    for (let k = 0; k < 10; k++) {
        const dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
        E -= dE;
        if (Math.abs(dE) < 1e-10) break;
    }
    return E;
}

// Position héliocentrique en coordonnées écliptiques (UA) à une date donnée
function eclipticPosition(p, timeDays) {
    const period = orbitalPeriodDays(p.a);
    const M = deg2rad(p.L - p.longPeri) + 2 * Math.PI * timeDays / period;
    const E = solveKepler(M, p.e);
    const nu = 2 * Math.atan2(
        Math.sqrt(1 + p.e) * Math.sin(E / 2),
        Math.sqrt(1 - p.e) * Math.cos(E / 2)
    );
    const r = p.a * (1 - p.e * Math.cos(E));
    const u = deg2rad(p.longPeri - p.longNode) + nu;
    const N = deg2rad(p.longNode);
    const inc = deg2rad(p.inc);
    const x = r * (Math.cos(N) * Math.cos(u) - Math.sin(N) * Math.sin(u) * Math.cos(inc));
    const y = r * (Math.sin(N) * Math.cos(u) + Math.cos(N) * Math.sin(u) * Math.cos(inc));
    const z = r * (Math.sin(u) * Math.sin(inc));
    return { x: x, y: y, z: z, r: r };
}

// Traçé complet de l'orbite elliptique (échantillonnage de l'anomalie excentrique)
function orbitPoints(p, segments) {
    const pts = [];
    const omega = deg2rad(p.longPeri - p.longNode);
    const N = deg2rad(p.longNode);
    const inc = deg2rad(p.inc);
    for (let k = 0; k <= segments; k++) {
        const E = k / segments * 2 * Math.PI;
        const nu = 2 * Math.atan2(
            Math.sqrt(1 + p.e) * Math.sin(E / 2),
            Math.sqrt(1 - p.e) * Math.cos(E / 2)
        );
        const r = p.a * (1 - p.e * Math.cos(E));
        const u = omega + nu;
        const x = r * (Math.cos(N) * Math.cos(u) - Math.sin(N) * Math.sin(u) * Math.cos(inc));
        const y = r * (Math.sin(N) * Math.cos(u) + Math.cos(N) * Math.sin(u) * Math.cos(inc));
        const z = r * (Math.sin(u) * Math.sin(inc));
        pts.push(eclipticToScene(x, y, z, r));
    }
    return pts;
}

// Conversion écliptique -> scène three.js (Y = nord écliptique) + échelle d'affichage
function eclipticToScene(x, y, z, rAU) {
    const d = displayDistance(rAU);
    const k = rAU > 1e-12 ? d / rAU : 0;
    return new THREE.Vector3(x * k, z * k, -y * k);
}

let distanceMode = 'compressed';

function displayDistance(rAU) {
    // Mode compressé : racine carrée pour garder Neptune visible à l'écran
    // Mode réel : distances strictement proportionnelles (1 UA = 15 unités)
    return distanceMode === 'real' ? rAU * 15 : 16 * Math.sqrt(rAU);
}

function displayRadius(diameterKm) {
    // Tailles relatives compressées (racine carrée) pour la lisibilité
    return 0.9 * Math.sqrt(diameterKm / EARTH_DIAMETER);
}

function periodText(p) {
    const d = orbitalPeriodDays(p.a);
    if (d > 400) {
        return (d / YEAR_DAYS).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ans';
    }
    return d.toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' jours';
}

function rotationText(rd) {
    const retro = rd < 0 ? ' (rétrograde)' : '';
    const a = Math.abs(rd);
    if (a < 1) {
        return (a * 24).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' h' + retro;
    }
    return a.toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' j' + retro;
}

// ============================================================================
// APPARENCE : couleur dominante et largeur du nom, qui suit le diamètre réel
// ============================================================================
const COULEURS = {
    soleil: '#ffc04d', mercure: '#c9b49a', venus: '#f3cb86', terre: '#74b8ff', lune: '#d5d9e4',
    mars: '#ff8353', jupiter: '#ecb98f', saturne: '#f4dca4', uranus: '#a2eaee', neptune: '#7a98ff'
};

const soleilData = {
    id: 'soleil', name: 'Soleil', type: 'Étoile naine jaune',
    diameter: 1392700, tilt: 7.25, temp: 'environ 5 500 °C (surface)', moons: '—',
    periodOverride: '—', rotationOverride: 'environ 25 j (équateur)', distanceOverride: '—',
    desc: "Notre étoile concentre plus de 99 % de la masse du système solaire. Sa lumière met un peu plus de huit minutes à nous parvenir."
};

function astre(id) {
    if (id === 'soleil') return soleilData;
    if (id === 'lune') return moonData;
    return planetsData.find(p => p.id === id);
}

// Axe « largeur » de la police Anybody (50 à 150) : Mercure étroit, Jupiter immense
function largeurNom(diametre) {
    const k = Math.log(diametre / 4879) / Math.log(139820 / 4879);
    return Math.round(50 + 100 * Math.min(1, Math.max(0, k)));
}

const jourJ2000 = (...utc) => (Date.UTC(...utc) - J2000_MS) / MS_PER_DAY;

// ============================================================================
// TRAJECTOIRES INTERPLANÉTAIRES : problème de Lambert (variables universelles)
// Donne l'arc de conique réel reliant deux positions en un temps imposé.
// Unités : UA et jours. Repère écliptique héliocentrique.
// ============================================================================
const MU_SOLEIL = Math.pow(2 * Math.PI / YEAR_DAYS, 2);
const AU_PAR_JOUR_EN_KM_S = AU_MILLION_KM * 1e6 / 86400;

function lambert(p1, p2, dt) {
    const r1 = Math.hypot(p1.x, p1.y, p1.z), r2 = Math.hypot(p2.x, p2.y, p2.z);
    let dTheta = Math.acos((p1.x * p2.x + p1.y * p2.y + p1.z * p2.z) / (r1 * r2));
    if (p1.x * p2.y - p1.y * p2.x < 0) dTheta = 2 * Math.PI - dTheta;
    const A = Math.sin(dTheta) * Math.sqrt(r1 * r2 / (1 - Math.cos(dTheta)));
    const C = z => z > 1e-6 ? (1 - Math.cos(Math.sqrt(z))) / z : z < -1e-6 ? (Math.cosh(Math.sqrt(-z)) - 1) / -z : 0.5;
    const S = z => {
        if (z > 1e-6) { const s = Math.sqrt(z); return (s - Math.sin(s)) / (s * s * s); }
        if (z < -1e-6) { const s = Math.sqrt(-z); return (Math.sinh(s) - s) / (s * s * s); }
        return 1 / 6;
    };
    const y = z => r1 + r2 + A * (z * S(z) - 1) / Math.sqrt(C(z));
    const F = z => {
        const Y = y(z);
        if (Y < 0) return -1;
        return Math.pow(Y / C(z), 1.5) * S(z) + A * Math.sqrt(Y) - Math.sqrt(MU_SOLEIL) * dt;
    };
    let bas = -60, haut = 4 * Math.PI * Math.PI - 1e-4;
    for (let k = 0; k < 90; k++) {
        const m = (bas + haut) / 2;
        if (F(m) > 0) haut = m; else bas = m;
    }
    const Y = y((bas + haut) / 2);
    const f = 1 - Y / r1, g = A * Math.sqrt(Y / MU_SOLEIL);
    return { x: (p2.x - f * p1.x) / g, y: (p2.y - f * p1.y) / g, z: (p2.z - f * p1.z) / g };
}

// Intègre la trajectoire balistique et renvoie n + 1 échantillons {x, y, z, r, v (km/s), t (jours)}
function propager(p, v, dt, n) {
    const etat = [p.x, p.y, p.z, v.x, v.y, v.z];
    const deriv = e => {
        const k = -MU_SOLEIL / Math.pow(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], 1.5);
        return [e[3], e[4], e[5], k * e[0], k * e[1], k * e[2]];
    };
    const plus = (a, b, k) => a.map((x, i) => x + b[i] * k);
    const sortie = [];
    const sous = 6, h = dt / n / sous;
    let e = etat;
    for (let i = 0; i <= n; i++) {
        sortie.push({
            x: e[0], y: e[1], z: e[2], r: Math.hypot(e[0], e[1], e[2]),
            v: Math.hypot(e[3], e[4], e[5]) * AU_PAR_JOUR_EN_KM_S, t: i * dt / n,
            vx: e[3], vy: e[4], vz: e[5]
        });
        for (let s = 0; s < sous; s++) {
            const k1 = deriv(e), k2 = deriv(plus(e, k1, h / 2)), k3 = deriv(plus(e, k2, h / 2)), k4 = deriv(plus(e, k3, h));
            e = e.map((x, j) => x + h / 6 * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]));
        }
    }
    return sortie;
}