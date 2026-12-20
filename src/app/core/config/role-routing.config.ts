import type { KpiDashboardSlug } from '../../shared/service/dashboards/kpi-dashboard.service';

export type LayoutType = 'superadmin' | 'adminrh' | 'formateur' | 'employe' | 'manager';

// Rôle « Manager » : de type rh en base, mais son espace est l'espace Manager (jamais l'espace RH)
export const ROLE_MANAGER = 'Manager';

export interface RoleRoutingConfig {
  roleIds: number[];
  defaultRoute: string;
  layout: LayoutType;
}

export const ROLE_ROUTING: RoleRoutingConfig[] = [
  {
    roleIds: [1],
    defaultRoute: '/superadmin/superadmin-user-list',
    layout: 'superadmin',
  },
  {
    // Admin RH, Responsable RH, Admin Holding, + tout rôle créé par RH (type='rh') ; le rôle Manager a son propre espace
    roleIds: [4, 5, 9, 14],
    defaultRoute: '/adminrh/adminrh-user-list',
    layout: 'adminrh',
  },
  {
    // Formateur, Consultant (Gestionnaire de compte, id 6, fait partie de l'équipe Pyramide LMS :
    // type « admin » → espace superadmin, comme les autres rôles plateforme)
    roleIds: [3, 10, 13],
    defaultRoute: '/instructor/instructor-course-grid',
    layout: 'formateur',
  },
  {
    roleIds: [2],
    defaultRoute: '/student/student-dashboard',
    layout: 'employe',
  },
  {
    // Rôle Manager, reconnu par son nom (voir ROLE_MANAGER) : arrive sur son dashboard Manager.
    // Sans collaborateur rattaché, l'espace Manager lui est fermé : il retombe sur l'espace employé.
    roleIds: [],
    defaultRoute: '/student/student-dashboard',
    layout: 'manager',
  },
];

// Dashboards KPI. Un profil ne voit qu'UN dashboard par espace : celui de son rôle (DASHBOARD_DU_ROLE),
// même si la hiérarchie lui donne d'autres permissions « voir dashboard … ». En mode apprenant, formateur
// ou manager, c'est le dashboard de ce mode (employé, formateur, manager).
// Exception : le Super Admin voit tous les dashboards auxquels il a droit (menu : libellés `titre`).
// L'ordre de KPI_ROUTES ne départage que les rôles absents de DASHBOARD_DU_ROLE (rôles créés par un RH).
// Le dashboard manager n'est retenu que si l'utilisateur a au moins un N-1 (managerGuard).
export interface KpiRoute {
  permission: string;
  route: string;
  /** Libellé du lien quand il est seul dans le menu. */
  label: string;
  /** Libellé distinctif, quand plusieurs dashboards sont listés (Super Admin). */
  titre: string;
  icon: string;
  manager?: boolean;
}

// Dashboards de l'équipe Pyramide LMS (domaine plateforme), servis dans l'espace /superadmin.
// Une entrée = une route /superadmin/dashboard-<slug>, une permission « voir dashboard <slug> ».
export interface KpiPlateforme {
  slug: KpiDashboardSlug;
  label: string;
  titre: string;
}

export const KPI_PLATEFORME: KpiPlateforme[] = [
  { slug: 'sa-ceo',               label: 'Dashboard',                titre: 'Dashboard CEO' },
  { slug: 'sa-cto',               label: 'Dashboard',                titre: 'Dashboard CTO' },
  { slug: 'sa-coo',               label: 'Dashboard',                titre: 'Dashboard COO' },
  { slug: 'customer-experience',  label: 'Dashboard',                titre: 'Dashboard Customer Experience' },
  { slug: 'head-sales',           label: 'Dashboard',                titre: 'Dashboard Sales' },
  { slug: 'head-marketing',       label: 'Dashboard',                titre: 'Dashboard Marketing' },
  { slug: 'head-product',         label: 'Dashboard',                titre: 'Dashboard Product' },
  { slug: 'gestionnaire-comptes', label: 'Mon portefeuille clients', titre: 'Portefeuille clients' },
  { slug: 'qa',                   label: 'Dashboard',                titre: 'Dashboard QA' },
];

export const kpiPlateformeRoute = (slug: string) => `/superadmin/dashboard-${slug}`;
export const kpiPlateformePermission = (slug: string) => `voir dashboard ${slug}`;

export const KPI_ROUTES: KpiRoute[] = [
  ...KPI_PLATEFORME.map(k => ({
    permission: kpiPlateformePermission(k.slug), route: kpiPlateformeRoute(k.slug), label: k.label, titre: k.titre, icon: 'isax-chart-2',
  })),
  { permission: 'voir dashboard direction',      route: '/adminrh/dashboard-direction',      label: 'Dashboard',        titre: 'Dashboard Direction',      icon: 'isax-building' },
  { permission: 'voir dashboard admin-rh',       route: '/adminrh/dashboard-admin-rh',       label: 'Dashboard',        titre: 'Dashboard Admin RH',       icon: 'isax-chart-2' },
  { permission: 'voir dashboard responsable-rh', route: '/adminrh/dashboard-responsable-rh', label: 'Dashboard',        titre: 'Dashboard Responsable RH', icon: 'isax-chart-2' },
  { permission: 'voir dashboard dsi',            route: '/adminrh/dashboard-dsi',            label: 'Dashboard',        titre: 'Dashboard DSI',            icon: 'isax-monitor' },
  { permission: 'voir dashboard formateur',      route: '/instructor/dashboard-formateur',   label: 'Dashboard',        titre: 'Dashboard Formateur',      icon: 'isax-chart-2' },
  { permission: 'voir dashboard consultant',     route: '/instructor/dashboard-consultant',  label: 'Suivi de mission', titre: 'Suivi de mission',         icon: 'isax-chart-2' },
  { permission: 'voir dashboard manager',        route: '/manager/dashboard-manager',        label: 'Dashboard',        titre: 'Dashboard Manager',        icon: 'isax-chart-2', manager: true },
  { permission: 'voir dashboard employe',        route: '/student/dashboard-employe',        label: 'Dashboard',        titre: 'Dashboard Employé',        icon: 'isax-chart-2' },
];

/**
 * Dashboard propre à chaque rôle (nom du rôle direct → permission du dashboard).
 * Retenu seulement si l'utilisateur détient la permission ; sinon, premier dashboard autorisé de l'espace.
 */
export const DASHBOARD_DU_ROLE: Record<string, string> = {
  // Équipe Pyramide LMS (le Super Admin a la vue globale CEO)
  'Super Admin':                  'voir dashboard sa-ceo',
  'Super Admin CEO':              'voir dashboard sa-ceo',
  'Super Admin CTO':              'voir dashboard sa-cto',
  'Super Admin COO':              'voir dashboard sa-coo',
  'Head of Customer Experience':  'voir dashboard customer-experience',
  'Head of Sales':                'voir dashboard head-sales',
  'Head of Marketing':            'voir dashboard head-marketing',
  'Head of Product':              'voir dashboard head-product',
  'Gestionnaire de compte':       'voir dashboard gestionnaire-comptes',
  'QA-Testeur':                   'voir dashboard qa',
  // Entreprise cliente
  'Super Admin RH Holding':       'voir dashboard admin-rh',
  'Administrateur RH Holding':    'voir dashboard admin-rh',
  'Admin RH Holding':             'voir dashboard admin-rh',
  'Administrateur entreprise':    'voir dashboard direction',
  'Admin RH':                     'voir dashboard admin-rh',
  'Responsable RH':               'voir dashboard responsable-rh',
  'Direction':                    'voir dashboard direction',
  'DSI':                          'voir dashboard dsi',
  'Admin IT':                     'voir dashboard dsi',
  'Formateur':                    'voir dashboard formateur',
  'Consultant Externe':           'voir dashboard consultant',
  'Consultant':                   'voir dashboard consultant',
  'Manager':                      'voir dashboard manager',
  'Employé':                      'voir dashboard employe',
};

// Layouts autorisés par préfixe de route
// Tous les profils non-employé peuvent accéder à /student (mode apprenant) et /courses
// /manager : tout profil peut être N+1 — l'accès réel est contrôlé par managerGuard (hiérarchie)
export const LAYOUT_ROUTE_PREFIXES: Record<LayoutType, string[]> = {
  superadmin: ['/superadmin', '/student', '/instructor', '/courses', '/manager'],
  adminrh:    ['/adminrh',    '/student', '/instructor', '/courses', '/manager'],
  formateur:  ['/instructor', '/student',               '/courses', '/manager'],
  employe:    ['/student',                              '/courses', '/manager'],
  manager:    ['/manager', '/student',                  '/courses'],
};
