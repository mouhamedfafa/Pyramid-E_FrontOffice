import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import {
  ROLE_ROUTING,
  LAYOUT_ROUTE_PREFIXES,
  KPI_ROUTES,
  DASHBOARD_DU_ROLE,
  KpiRoute,
  LayoutType,
  ROLE_MANAGER,
  RoleRoutingConfig,
} from '../config/role-routing.config';
import { AuthService } from '../../shared/service/authentification/auth.service';

@Injectable({ providedIn: 'root' })
export class RoleRedirectService {

  constructor(private router: Router, private authService: AuthService) {}

  // Résout la config pour un role_id donné.
  // Pour les rôles dynamiques créés par un AdminRH (non listés dans roleIds),
  // on se base sur le champ `type` retourné par le backend au login.
  resolveConfig(roleId: number, roleType?: string, roleNames?: string[]): RoleRoutingConfig | null {
    // 0. Rôle Manager : type rh en base, mais espace Manager (testé avant le type)
    if (this.estRoleManager(roleNames)) {
      return ROLE_ROUTING.find(c => c.layout === 'manager') ?? null;
    }

    // 1. Correspondance directe par role_id
    const numericRoleId = Number(roleId);
    const direct = ROLE_ROUTING.find(c => c.roleIds.includes(numericRoleId));
    if (direct) return direct;

    // 2. Rôle dynamique : se baser sur le type fourni par le backend
    if (roleType) {
      const layout = this.typeToLayout(roleType);
      if (layout) {
        const byType = ROLE_ROUTING.find(c => c.layout === layout);
        if (byType) return byType;
      }
    }

    // 3. Fallback via noms de rôles Spatie stockés au login
    if (roleNames?.length) {
      for (const name of roleNames) {
        const layout = this.roleNameToLayout(name);
        if (layout) {
          const byName = ROLE_ROUTING.find(c => c.layout === layout);
          if (byName) return byName;
        }
      }
    }

    return null;
  }

  // Redirige après connexion : dashboard KPI du profil, sinon page par défaut du layout
  redirectAfterLogin(roleId: number, roleType?: string, roleNames?: string[]): void {
    const user = this.authService.getUser();
    const names = roleNames ?? user?.roles ?? [];
    const config = this.resolveConfig(roleId, roleType ?? user?.role_type, names);
    if (config) {
      this.router.navigate([this.kpiRoute(config.layout) ?? config.defaultRoute]);
    } else {
      // Rôle inconnu → page générique
      this.router.navigate(['/index']);
    }
  }

  // Dashboard KPI de la page d'accueil : celui du rôle, sinon le premier autorisé (permission + layout).
  // `avecManager` = false pour managerGuard, sinon un non-N+1 renvoyé vers /manager/dashboard-manager bouclerait.
  private kpiRoute(layout: LayoutType, avecManager = true): string | null {
    const user = this.authService.getUser();
    const allowed = LAYOUT_ROUTE_PREFIXES[layout];
    const autorise = (k: KpiRoute) =>
      this.authService.hasPermission(k.permission)
      && (!k.manager || (avecManager && !!user?.['is_manager']))
      && (layout === 'superadmin' || allowed.some(prefix => k.route.startsWith(prefix)));

    const propre = this.dashboardDuRole();
    if (propre && autorise(propre)) return propre.route;
    return KPI_ROUTES.find(autorise)?.route ?? null;
  }

  /**
   * LE dashboard d'un espace ('/superadmin', '/adminrh', '/instructor', '/student', '/manager') : un seul par espace.
   * Celui du rôle s'il est servi dans cet espace, sinon le premier autorisé de l'espace (mode apprenant,
   * formateur ou manager d'un autre profil, rôle créé par un RH). Les dashboards hérités par la hiérarchie
   * ne s'affichent donc pas. Le statut N+1 n'est pas revérifié : dans /manager, managerGuard l'a déjà contrôlé.
   */
  dashboardEspace(espace: string): KpiRoute | null {
    const propre = this.dashboardDuRole();
    if (propre?.route.startsWith(espace + '/')) return propre;
    return KPI_ROUTES.find(k => k.route.startsWith(espace + '/') && this.authService.hasPermission(k.permission)) ?? null;
  }

  kpiRouteEspace(espace: string): string | null {
    return this.dashboardEspace(espace)?.route ?? null;
  }

  /**
   * Dashboards affichés dans le menu d'un espace : le seul dashboard du profil (dashboardEspace),
   * sauf pour le Super Admin, qui voit tous ceux de l'espace auxquels il a droit (le sien en tête).
   */
  dashboardsEspace(espace: string): KpiRoute[] {
    const principal = this.dashboardEspace(espace);
    if (!principal) return [];
    if (!this.estSuperAdmin()) return [principal];
    return [principal, ...KPI_ROUTES.filter(k =>
      k !== principal && k.route.startsWith(espace + '/') && this.authService.hasPermission(k.permission))];
  }

  private estSuperAdmin(): boolean {
    return Number(this.authService.getUser()?.role_id) === 1;
  }

  /** Dashboard propre au rôle direct de l'utilisateur (DASHBOARD_DU_ROLE), s'il en détient la permission. */
  private dashboardDuRole(): KpiRoute | null {
    const user = this.authService.getUser();
    if (!user) return null;
    const nomRole: string | undefined = Number(user.role_id) === 1 ? 'Super Admin' : (user['role_name'] ?? user.roles?.[0]);
    const permission = nomRole ? DASHBOARD_DU_ROLE[nomRole] : undefined;
    const kpi = permission ? KPI_ROUTES.find(k => k.permission === permission) : undefined;
    return kpi && this.authService.hasPermission(kpi.permission) ? kpi : null;
  }

  // Retourne le layout de l'utilisateur connecté
  getCurrentLayout(): LayoutType | null {
    const user = this.authService.getUser();
    if (!user) return null;
    const config = this.resolveConfig(
      user.role_id,
      user.role_type ?? user['role_type'],
      user.roles ?? []
    );
    return config?.layout ?? null;
  }

  // Vérifie qu'une URL appartient au layout de l'utilisateur connecté
  canAccessUrl(url: string): boolean {
    const layout = this.getCurrentLayout();
    if (!layout) return false;
    // Superadmin accède à tout
    if (layout === 'superadmin') return true;
    const allowed = LAYOUT_ROUTE_PREFIXES[layout];
    return allowed.some(prefix => url.startsWith(prefix));
  }

  // Retourne la route par défaut de l'utilisateur connecté
  getDefaultRoute(avecManager = true): string {
    const user = this.authService.getUser();
    if (!user) return '/auth/login';
    const config = this.resolveConfig(user.role_id, user.role_type, user.roles ?? []);
    if (!config) return '/index';
    return this.kpiRoute(config.layout, avecManager) ?? config.defaultRoute;
  }

  /** Nom du rôle direct renvoyé à la connexion (role_name), sinon rôles Spatie (sessions ouvertes avant). */
  private estRoleManager(roleNames?: string[]): boolean {
    const nomRole = this.authService.getUser()?.['role_name'];
    return nomRole ? nomRole === ROLE_MANAGER : !!roleNames?.includes(ROLE_MANAGER);
  }

  private typeToLayout(type: string): LayoutType | null {
    const map: Record<string, LayoutType> = {
      rh:         'adminrh',
      formateur:  'formateur',
      employe:    'employe',
      admin:      'superadmin',
    };
    return map[type.toLowerCase()] ?? null;
  }

  private roleNameToLayout(roleName: string): LayoutType | null {
    const lower = roleName.toLowerCase();
    if (lower.includes('formateur') || lower.includes('consultant') || lower.includes('gestionnaire de contenu')) {
      return 'formateur';
    }
    if (lower.includes('rh') || lower.includes('responsable') || lower.includes('manager')) {
      return 'adminrh';
    }
    if (lower.includes('super admin') || lower.includes('superadmin') || lower.includes('admin')) {
      return 'superadmin';
    }
    if (lower.includes('employ') || lower.includes('étudiant') || lower.includes('student')) {
      return 'employe';
    }
    return null;
  }
}
