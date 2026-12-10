-- Prix de lancement décidés par Damien le 9 décembre 2026 (TTC, par mois) : Pro 7,99 €, Worker 14,99 €.
-- La landing, la page /tarifs, le paywall du tableau et la vérification du checkout Whop lisent tous cette table.
-- Avant de l'appliquer en ligne : régler la variante Whop de Pro à 7,99 € TTC, sinon la fonction whop refusera le checkout.
update public.plans set prix_mensuel_ttc_centimes = 799 where id = 'pro';
update public.plans set prix_mensuel_ttc_centimes = 1499 where id = 'worker';
