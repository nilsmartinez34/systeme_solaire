// ============================================================================
// APPRENDRE : comparaison des tailles à l'échelle, quiz, tableau
// ============================================================================
const Apprendre = (() => {
    const $ = id => document.getElementById(id);
    const KM_PAR_PX = 139820 / 300;          // Jupiter mesure 300 px

    function init() {
        const e = $('echelle');
        const dSoleil = 1392700 / KM_PAR_PX;
        e.innerHTML = `<div class="echelle-soleil" style="width:${dSoleil}px;height:${dSoleil}px"></div>` + planetsData.map(p => {
            const t = p.diameter / KM_PAR_PX;
            const anneau = p.id === 'saturne'
                ? `<svg viewBox="-120 -45 240 90" aria-hidden="true"><defs>
                    <mask id="ar"><rect x="-120" y="-45" width="240" height="45" fill="#fff"/><circle r="50" fill="#000"/></mask><clipPath id="av"><path d="M-120 0H120V45H-120Z"/></clipPath>
                    <g id="an" transform="scale(1 .3)" fill="none"><circle r="69" stroke="#8d7c60" stroke-opacity=".55" stroke-width="13"/><circle r="81" stroke="#cdb68a" stroke-width="11"/><circle r="92" stroke="#ead9b0" stroke-width="11"/><circle r="107" stroke="#b9a681" stroke-opacity=".9" stroke-width="12"/><circle r="110" stroke="#6d614c" stroke-width="1"/></g></defs>
                    <g mask="url(#ar)"><use href="#an"/></g><g clip-path="url(#av)"><use href="#an"/></g></svg>` : '';
            return `<figure><div class="boule ${p.id}" style="--t:${t.toFixed(1)}px;background-image:url(${p.texture})">${anneau}</div>
                <figcaption>${p.name}<span>${p.diameter.toLocaleString('fr-FR')} km</span></figcaption></figure>`;
        }).join('');

        $('table-planetes').innerHTML = planetsData.map(p => `<tr>
            <td><button data-id="${p.id}"><span class="disque" style="--t:22px;background-image:url(${p.texture})"></span>${p.name}</button></td>
            <td>${p.type}</td><td>${p.diameter.toLocaleString('fr-FR')} km</td>
            <td>${(p.a * AU_MILLION_KM).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} M km</td>
            <td>${periodText(p)}</td><td>${rotationText(p.rotationDays)}</td></tr>`).join('');
        $('table-planetes').addEventListener('click', ev => {
            const b = ev.target.closest('button');
            if (b) { App.aller('explorer'); Explorer.viser(b.dataset.id); }
        });
        nouveauQuiz();
    }

    // ------------------------------------------------------------------- Quiz
    const TOTAL = 8;
    let reponses, question, vues;

    const melanger = t => {
        const a = t.slice();
        for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
        return a;
    };

    const sujet = p => p.id === 'terre' ? 'La Terre' : p.name;
    const de = p => p.id === 'terre' ? 'de la Terre' : /^[AEIOU]/.test(p.name) ? "d'" + p.name : 'de ' + p.name;

    const MODELES = [
        choix => ({ q: 'Laquelle est la plus grande ?', bonne: max(choix, p => p.diameter), dit: b => `${sujet(b)} mesure ${b.diameter.toLocaleString('fr-FR')} km de diamètre.` }),
        choix => ({ q: 'Laquelle est la plus petite ?', bonne: max(choix, p => -p.diameter), dit: b => `${sujet(b)} ne mesure que ${b.diameter.toLocaleString('fr-FR')} km de diamètre.` }),
        choix => ({ q: 'Laquelle est la plus proche du Soleil ?', bonne: max(choix, p => -p.a), dit: b => `${sujet(b)} tourne à ${(b.a * AU_MILLION_KM).toLocaleString('fr-FR', { maximumFractionDigits: 0 })} millions de km du Soleil en moyenne.` }),
        choix => { const b = choix[0]; return { q: `Où une année dure-t-elle ${periodText(b)} ?`, bonne: b, dit: x => `${sujet(x)} met ${periodText(x)} pour faire le tour du Soleil.` }; },
        choix => { const b = choix[0]; return { q: `Où un tour sur soi-même prend-il ${rotationText(b.rotationDays)} ?`, bonne: b, dit: x => `C'est la durée du jour sidéral ${de(x)}.` }; },
        choix => { const b = choix[0]; return { q: `Où l'axe est-il incliné de ${b.tilt.toLocaleString('fr-FR')}° ?`, bonne: b, dit: x => `L'axe ${de(x)} penche de ${x.tilt.toLocaleString('fr-FR')}°.` }; },
        choix => { const b = choix[0]; return { q: `Où relève-t-on cette température : ${b.temp} ?`, bonne: b, dit: x => `Il s'agit ${de(x)}.` }; }
    ];
    function max(t, f) { return t.reduce((a, b) => f(b) > f(a) ? b : a); }

    function nouveauQuiz() {
        reponses = [];
        vues = new Set();
        poser();
    }

    function poser() {
        do {
            const choix = melanger(planetsData).slice(0, 4);
            question = melanger(MODELES)[0](choix);
            question.choix = melanger(choix);
        } while (vues.has(question.q + question.bonne.id));
        vues.add(question.q + question.bonne.id);
        dessiner();
    }

    function dessiner(choisie) {
        const points = Array.from({ length: TOTAL }, (_, i) => `<i class="${i in reponses ? (reponses[i] ? 'juste' : 'faux') : ''}"></i>`).join('');
        const tete = `<div class="quiz-tete"><h2 class="titre">Quiz</h2><div class="quiz-points" role="img" aria-label="${reponses.filter(Boolean).length} bonnes réponses sur ${reponses.length}">${points}</div></div>`;
        const fini = choisie && reponses.length === TOTAL;
        const juste = choisie && choisie === question.bonne.id;
        const n = reponses.filter(Boolean).length;
        const retour = !choisie ? '' :
            `<p>${juste ? 'Bonne réponse.' : `Raté, c'était ${question.bonne.id === 'terre' ? 'la Terre' : question.bonne.name}.`} ${question.dit(question.bonne)}${fini ? ` <strong>Score final : ${n} sur ${TOTAL}.</strong>` : ''}</p>
             <button id="quiz-suite" class="bouton plein">${fini ? 'Rejouer le quiz' : 'Question suivante'}</button>`;
        $('quiz').innerHTML = tete + `<p class="quiz-question">${question.q}</p>
            <div class="quiz-choix">${question.choix.map(p => {
                const cls = !choisie ? '' : p.id === question.bonne.id ? 'juste' : p.id === choisie ? 'faux' : '';
                return `<button data-id="${p.id}" class="${cls}" ${choisie ? 'disabled' : ''}><span class="disque ${p.id}" style="--t:64px;background-image:url(${p.texture})"></span>${p.name}</button>`;
            }).join('')}</div>
            <div class="quiz-retour" aria-live="polite">${retour}</div>`;
        $('quiz').querySelectorAll('.quiz-choix button').forEach(b => b.addEventListener('click', () => {
            const ok = b.dataset.id === question.bonne.id;
            reponses.push(ok);
            Son.reveiller();
            if (ok) Son.bonus(); else Son.touche();
            dessiner(b.dataset.id);
            $('quiz-suite').focus({ preventScroll: true });
        }));
        const suite = $('quiz-suite');
        if (suite) suite.addEventListener('click', fini ? nouveauQuiz : poser);
    }

    return { init };
})();
