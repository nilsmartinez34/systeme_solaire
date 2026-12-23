// ============================================================================
// Corrections d'ordre de dessin, calculées avec l'outil d'audit du kit anatomy :
// profondeur réelle comparée partout où deux pièces se recouvrent, à plusieurs
// instants de chaque mission. À recalculer si la forme d'une machine change.
// ============================================================================
window.ORDRE_ANATOMY = {
    iss: { pont: 13.87, deflecteur: 12.76, bride0: 19.07, 'bride.tete0': 17.64, bride1: 10.19, 'bride.tete1': 7.93, bride2: 15.2, 'bride.tete2': 12.31, bride3: 11.95, 'bride.tete3': 9.46, 'corps.s1': 0.4, 'chariot.s1': 3.72, 'corps.s2': 17.75, 'corps.cu': 23.47, 'dragon.chariot': 13, 'dragon.bague': 11.38 },
    geo: { pont: 9.02, deflecteur: 7.91, bride0: 14.76, 'bride.tete0': 13.16, bride1: 13.25, 'bride.tete1': 11.82, bride2: 9.87, 'bride.tete2': 7.14, bride3: 11.3, 'bride.tete3': 8.44, 'corps.s1': 0.4, 'corps.s2': 7.01, 'corps.cu': 7.02, 'corps.coiffe': 16.62, cornet0: 0.65, propulseur1: 0.3 },
    apollo: { pont: 31.55, deflecteur: 30.44, bride0: 32.35, 'bride.tete0': 30.92, bride1: 26.94, 'bride.tete1': 24.67, bride2: 37.29, 'bride.tete2': 34.41, bride3: 30.57, 'bride.tete3': 28.09, paratonnerre: 1.53, 'corps.s1': 0.4, aileron0: 0.41, aileron1: 0.39, 'chariot.s1': 21.41, 'corps.s2': 0.56, 'chariot.s2': 3.37, 'corps.s3': 24.03, 'corps.cu': 24.04, 'chariot.lm': 11.5, 'bras.lm': 1.52, semelle0: 9.94, jambe0: 0.28, rotule0: 2.62, rotule1: 0.66, rotule2: 0.64 },
    mars: { pont: 11.27, deflecteur: 10.16, bride0: 17.85, 'bride.tete0': 16.18, bride1: 16.69, 'bride.tete1': 15.14, bride2: 11.36, 'bride.tete2': 8.64, bride3: 12.51, 'bride.tete3': 9.64, paratonnerre: 1.53, 'corps.s1': 0.4, 'chariot.s1': 7.35, 'bras.s1': 1.72, 'corps.s2': 11.41, 'corps.cu': 15.62, 'corps.coiffe': 15.63, bille: 0.23, 'pivot.a-1': 0.29, 'pivot.a1': 0.29, 'chariot.grue': 1.81, chassis: 4.52, 'cuve.bague0': 9.86, 'cuve.haute0': 7.36, 'cuve.bague1': 4.43, 'cuve.haute1': 1.93, moteur1: 1.73, moteur2: 0.65 },
    voyager: { pont: 7.58, deflecteur: 6.47, bride0: 14.41, 'bride.tete0': 12.82, bride1: 13.35, 'bride.tete1': 11.92, bride2: 7.33, 'bride.tete2': 4.61, bride3: 8.34, 'bride.tete3': 5.48, paratonnerre: 1.53, 'corps.s1': 0.4, 'chariot.s1': 0.89, 'corps.s2': 4.09, 'corps.s3': 11.05, 'corps.cu': 15.74, 'corps.coiffe': 15.75, rtg1: 5.19, rtg2: 1.79 }
};
