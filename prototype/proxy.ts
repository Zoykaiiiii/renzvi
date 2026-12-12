import { NextResponse, type NextRequest } from "next/server";

// Langue de la landing selon le navigateur (en-tête Accept-Language) : français si le navigateur le préfère à l'anglais,
// sinon anglais (lancement aux États-Unis). L'adresse reste « / » ou « /tarifs » : on réécrit vers /fr/… ou /en/….
export function proxy(request: NextRequest) {
  const url = request.nextUrl.clone();
  url.pathname = `/${langue(request.headers.get("accept-language") ?? "")}${url.pathname === "/" ? "" : url.pathname}`;
  return NextResponse.rewrite(url);
}

export function langue(entete: string): "fr" | "en" {
  const choix = entete.split(",").map((morceau, rang) => {
    const [code, ...reste] = morceau.trim().toLowerCase().split(";");
    const q = Number(reste.find((r) => r.trim().startsWith("q="))?.trim().slice(2) ?? 1);
    return { code: code.slice(0, 2), q: Number.isFinite(q) ? q : 0, rang };
  }).filter((x) => x.q > 0 && (x.code === "fr" || x.code === "en"));
  choix.sort((a, b) => b.q - a.q || a.rang - b.rang);
  return choix[0]?.code === "fr" ? "fr" : "en";
}

export const config = { matcher: ["/", "/tarifs", "/bientot"] };
