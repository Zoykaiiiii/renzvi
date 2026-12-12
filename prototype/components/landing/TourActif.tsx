"use client";

import { useEffect } from "react";

/** Deuxième partie de l'accueil : allume dans la liste l'élément de la dernière image dont le haut a passé la ligne
 *  des 55 % de l'écran (mesuré sur la preview Framer : « Design » s'allume quand son image passe 53 %). Calculé à chaque
 *  défilement d'après les positions, donc juste aussi après un saut (rechargement en milieu de page, défilement rapide).
 *  Sans JavaScript, le premier reste allumé. */
export default function TourActif() {
  useEffect(() => {
    const items = [...document.querySelectorAll<HTMLElement>(".fz-tour-list > li")];
    const images = [...document.querySelectorAll<HTMLElement>(".fz-tour-imgs > figure")];
    let attente = 0;
    const maj = () => {
      attente = 0;
      const ligne = innerHeight * 0.55;
      let actif = 0;
      images.forEach((im, i) => { if (im.getBoundingClientRect().top < ligne) actif = i; });
      items.forEach((li, j) => li.toggleAttribute("data-actif", j === actif));
    };
    const demande = () => { if (!attente) attente = requestAnimationFrame(maj); };
    maj();
    addEventListener("scroll", demande, { passive: true });
    addEventListener("resize", demande);
    return () => { removeEventListener("scroll", demande); removeEventListener("resize", demande); cancelAnimationFrame(attente); };
  }, []);
  return null;
}
