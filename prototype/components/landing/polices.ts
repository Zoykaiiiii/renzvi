import { Inter, Mona_Sans } from "next/font/google";

// Polices de l'accueil et de /tarifs (mêmes pages, même habillage).
export const inter = Inter({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-inter" });
// GT Walsheim (titres de la référence) est payante : Mona Sans est la remplaçante libre conseillée (SIL OFL).
export const mona = Mona_Sans({ subsets: ["latin"], weight: "500", variable: "--font-mona" });
