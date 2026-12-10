import { existsSync } from "node:fs";
import { join } from "node:path";
import Image from "next/image";

/** Emplacement d'image de la landing. Le fichier vit dans site/landing/ (copié dans public/ au build) :
 *  présent, il s'affiche ; absent, un cadre gris donne son nom et sa taille conseillée. Pour changer une image, remplace le fichier. */
export default function Visuel({ nom, w, h, alt, sizes, priority = false, className = "" }:
  { nom: string; w: number; h: number; alt: string; sizes: string; priority?: boolean; className?: string }) {
  const present = existsSync(join(process.cwd(), "public", "landing", nom));
  return (
    <div className={`visuel ${className}`} style={{ aspectRatio: `${w} / ${h}` }}>
      {present
        ? <Image src={`/landing/${nom}`} alt={alt} fill sizes={sizes} priority={priority} />
        : <p className="visuel-vide" aria-hidden="true"><span>{nom}</span>{w} × {h}</p>}
    </div>
  );
}
