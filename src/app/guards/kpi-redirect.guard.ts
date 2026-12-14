import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { RoleRedirectService } from '../core/services/role-redirect.service';

/**
 * Anciens tableaux de bord : redirigés vers la page « Indicateurs KPI » du même espace
 * (lien de menu, d'en-tête, bouton « Mode apprenant » ou URL saisie).
 * Sans dashboard KPI autorisé dans cet espace, l'ancienne page reste affichée
 * (ex. un formateur en mode apprenant sans « voir dashboard employe »).
 */
export const kpiRedirectGuard: CanActivateFn = (_route, state) => {
  const redirect = inject(RoleRedirectService);
  const router = inject(Router);

  const espace = '/' + (state.url.split(/[/?#]/)[1] ?? '');
  const cible = redirect.kpiRouteEspace(espace);

  return cible && cible !== state.url ? router.createUrlTree([cible]) : true;
};

/**
 * Dashboards KPI : un profil n'ouvre que le dashboard de son rôle dans cet espace, même si la hiérarchie
 * lui donne d'autres permissions « voir dashboard … » (Super Admin : tous ceux auxquels il a droit).
 * L'URL d'un autre dashboard renvoie vers le sien.
 * À placer après PermissionGuard (sans aucun dashboard autorisé, c'est lui qui refuse l'accès).
 */
export const dashboardProfilGuard: CanActivateFn = (_route, state) => {
  const redirect = inject(RoleRedirectService);
  const router = inject(Router);

  const url = state.url.split(/[?#]/)[0];
  const autorises = redirect.dashboardsEspace('/' + (url.split('/')[1] ?? ''));

  return !autorises.length || autorises.some(k => k.route === url) ? true : router.createUrlTree([autorises[0].route]);
};
