// ============================================================================
// SON : tout est synthétisé, aucun fichier audio. Rien ne joue avant un clic.
// ============================================================================
const Son = (() => {
    let ctx, sortie, gronde, filtre, actif = true;
    try { actif = localStorage.getItem('systeme-solaire-son') !== 'non'; } catch (e) { /* stockage indisponible */ }

    function reveiller() {
        if (!ctx) {
            const Classe = window.AudioContext || window.webkitAudioContext;
            if (!Classe) return false;
            ctx = new Classe();
            sortie = ctx.createGain();
            sortie.gain.value = actif ? 0.5 : 0;
            const comp = ctx.createDynamicsCompressor();
            sortie.connect(comp);
            comp.connect(ctx.destination);
            // Grondement des moteurs : bruit brun filtré, en boucle
            const buf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), d = buf.getChannelData(0);
            let b = 0;
            for (let i = 0; i < d.length; i++) { b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = b * 3.5; }
            const s = ctx.createBufferSource();
            s.buffer = buf; s.loop = true;
            filtre = ctx.createBiquadFilter();
            filtre.type = 'lowpass'; filtre.frequency.value = 300;
            gronde = ctx.createGain();
            gronde.gain.value = 0;
            s.connect(filtre); filtre.connect(gronde); gronde.connect(sortie);
            s.start();
        }
        if (ctx.state === 'suspended') ctx.resume();
        return true;
    }

    function moteur(force) {
        if (!ctx) return;
        gronde.gain.setTargetAtTime(force * 0.9, ctx.currentTime, 0.12);
        filtre.frequency.setTargetAtTime(160 + force * 620, ctx.currentTime, 0.2);
    }

    function note(type, f0, f1, duree, volume, retard) {
        if (!ctx || !actif) return;
        const t = ctx.currentTime + (retard || 0), o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(f0, t);
        o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + duree);
        g.gain.setValueAtTime(volume, t);
        g.gain.exponentialRampToValueAtTime(0.0008, t + duree);
        o.connect(g); g.connect(sortie);
        o.start(t); o.stop(t + duree + 0.02);
    }

    function souffle(duree, volume, frequence) {
        if (!ctx || !actif) return;
        const n = Math.floor(ctx.sampleRate * duree), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.2);
        const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        s.buffer = buf; f.type = 'lowpass'; f.frequency.value = frequence; g.gain.value = volume;
        s.connect(f); f.connect(g); g.connect(sortie);
        s.start();
    }

    return {
        reveiller, moteur,
        tir() { note('triangle', 880, 260, 0.09, 0.07); },
        touche() { note('square', 320, 140, 0.05, 0.035); },
        explosion(taille) { souffle(0.25 + taille * 0.25, 0.22 + taille * 0.16, 1500 - taille * 300); note('sine', 150, 38, 0.3 + taille * 0.15, 0.22); },
        impact() { souffle(0.7, 0.6, 420); note('sine', 90, 28, 0.7, 0.5); },
        bonus() { note('sine', 523, 523, 0.14, 0.14); note('sine', 784, 784, 0.22, 0.14, 0.09); },
        onde() { note('sine', 60, 900, 0.5, 0.25); souffle(0.6, 0.25, 2600); },
        vague() { note('triangle', 196, 196, 0.25, 0.14); note('triangle', 294, 294, 0.4, 0.14, 0.16); },
        fin() { note('triangle', 330, 82, 1.3, 0.25); },
        bip(aigu) { note('sine', aigu ? 1180 : 760, aigu ? 1180 : 760, aigu ? 0.4 : 0.12, 0.09); },
        get actif() { return actif; },
        basculer() {
            actif = !actif;
            try { localStorage.setItem('systeme-solaire-son', actif ? 'oui' : 'non'); } catch (e) { /* idem */ }
            if (sortie) sortie.gain.setTargetAtTime(actif ? 0.5 : 0, ctx.currentTime, 0.05);
            return actif;
        }
    };
})();
