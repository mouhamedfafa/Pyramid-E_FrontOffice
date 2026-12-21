import { AfterViewInit, Component, ElementRef, OnDestroy, ViewEncapsulation, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable, Subscription } from 'rxjs';
import { KpiDashboardService, KpiDashboardSlug } from '../../service/dashboards/kpi-dashboard.service';
import { AuthService } from '../../service/authentification/auth.service';
import { creerMoteurDashboard, MoteurDashboard } from './pyramide-dashboard.engine';
import { AdminrhThemeService } from '../../../features/adminrh/common/adminrh-theme.service';
import { InstructorThemeService } from '../../../features/instructor/common/instructor-theme.service';
import { StudentThemeService } from '../../../features/student/common/student-theme.service';
import { ManagerThemeService } from '../../../features/manager/common/manager-theme.service';
import { SuperadminThemeService } from '../../../features/superadmin/common/superadmin-theme.service';

/** Variables CSS du dashboard qu'un thème peut redéfinir (valeurs par défaut dans pyramide-dashboard.css). */
const VARIABLES_THEME = ['deep', 'deep2', 'deep3', 'teal', 'teal2', 'teal3', 'tealbg', 'tealpale', 'gold', 'goldl', 'gold2', 'goldbg'];
const palette = (deep: string, deep2: string, deep3: string, teal: string, teal2: string, teal3: string, tealbg: string, tealpale: string,
                 gold: string, goldl: string, gold2: string, goldbg: string) => ({ deep, deep2, deep3, teal, teal2, teal3, tealbg, tealpale, gold, goldl, gold2, goldbg });

/**
 * Couleurs des dashboards pour chaque thème du menu. « nuit » (par défaut) n'a pas d'entrée : ce sont les couleurs
 * du modèle. Les autres reprennent la couleur du menu (fond foncé), sa couleur principale et son accent.
 */
const PALETTES: Record<string, Record<string, string>> = {
  pyramide:  { deep: '#006F78', deep2: '#0B8E96', deep3: '#00565D', teal3: '#0B8E96' },
  navy:      palette('#161637', '#24245A', '#0F0F28', '#2E2E73', '#4B4BA0', '#3A3A85', '#ECECF6', '#B4B4D8', '#D4A843', '#E8C36A', '#92710A', '#FDF6E8'),
  teal:      palette('#0A2E2E', '#0F3D3D', '#061F1F', '#0F6E56', '#1A8A6E', '#137A60', '#E8F5EE', '#A7D8C6', '#6EE7B7', '#A7F3D0', '#0F6E56', '#E8F5EE'),
  turquoise: palette('#006F78', '#0B8E96', '#00565D', '#0D9488', '#14B8A6', '#0FA597', '#E6F7F5', '#99F6E4', '#2DD4BF', '#99F6E4', '#0F766E', '#E6F7F5'),
  plum:      palette('#2D1B3D', '#3D2652', '#1F1229', '#6D28D9', '#8B5CF6', '#7C3AED', '#F3EEFF', '#C4B5FD', '#C4B5FD', '#DDD6FE', '#6D28D9', '#F5F3FF'),
  indigo:    palette('#1E1B4B', '#2A2668', '#161238', '#4F46E5', '#818CF8', '#6366F1', '#EEF2FF', '#C7D2FE', '#A5B4FC', '#C7D2FE', '#4338CA', '#EEF2FF'),
  caramel:   palette('#3D2B1F', '#4E3828', '#2A1C14', '#9A5A1E', '#C17B3A', '#A8682A', '#FBF1E6', '#E3C29E', '#E0A458', '#F0C890', '#8A5A20', '#FBF1E6'),
  ember:     palette('#7C2D12', '#9A3412', '#5C1F0A', '#C2410C', '#EA580C', '#D9480F', '#FFF7ED', '#FDBA74', '#FB923C', '#FDBA74', '#9A3412', '#FFF7ED'),
  slate:     palette('#1E293B', '#334155', '#131B2A', '#2563EB', '#3B82F6', '#2F6FE0', '#EFF6FF', '#93C5FD', '#60A5FA', '#93C5FD', '#1D4ED8', '#EFF6FF'),
  ardoise:   palette('#0F172A', '#1E293B', '#0A0F1C', '#1D4ED8', '#3B82F6', '#2563EB', '#EFF6FF', '#93C5FD', '#60A5FA', '#93C5FD', '#1D4ED8', '#EFF6FF'),
};
PALETTES['prune'] = PALETTES['plum'];   // nom du thème dans les espaces Super Admin et Manager

/**
 * Page d'un dashboard KPI, rendue à l'identique du modèle « Pyramide LMS — Tableaux de bord V4.12 ».
 *
 * Chaque route déclare son profil dans `data.dashboard` et sa permission dans `data.permission` (PermissionGuard) ;
 * l'API applique la même permission. Le rendu est celui du modèle (pyramide-dashboard.engine.ts et
 * pyramide-dashboard.css, générés depuis le fichier HTML) : il s'exécute dans un Shadow DOM, si bien que les styles
 * de l'application ne s'y appliquent pas et que ceux du modèle n'en sortent pas.
 */
@Component({
  selector: 'app-kpi-dashboard-page',
  standalone: true,
  encapsulation: ViewEncapsulation.ShadowDom,
  styleUrls: ['./pyramide-dashboard.css'],
  template: `
    <div class="pyr-root">
      <div class="main">
        <div class="topbar" id="topbar">
          <div class="tb-icon" id="tbIcon"></div>
          <div><div class="tb-title" id="tbTitle"></div><div class="tb-sub" id="tbSub"></div></div>
          <div class="tb-right">
            <span class="tb-updated" id="tbUpdated"></span>
            <div class="bell" id="bell" title="Alertes de seuil"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg> <span class="bn none" id="bellN">0</span></div>
            <select class="fsel tb-sel" id="periodSel" style="display:none" title="Période des KPIs exprimés par semaine / mois / trimestre">
              <option value="week">Semaine</option><option value="month" selected>Mois</option><option value="quarter">Trimestre</option>
            </select>
            <button class="btn" id="exportBtn" data-act="exportPdf" style="display:none"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg> Export PDF</button>
          </div>
        </div>
        <div class="apanel" id="apanel"></div>
        <div class="content" id="content"><div class="screen"><p>Chargement du tableau de bord…</p></div></div>
      </div>
      <div class="print-wm" id="wm"></div>
    </div>
  `,
})
export class KpiDashboardPageComponent implements AfterViewInit, OnDestroy {
  private moteur?: MoteurDashboard;
  private themeSub?: Subscription;
  private readonly router = inject(Router);
  private readonly themes = {
    adminrh: inject(AdminrhThemeService), instructor: inject(InstructorThemeService), student: inject(StudentThemeService),
    manager: inject(ManagerThemeService), superadmin: inject(SuperadminThemeService),
  };

  constructor(
    private route: ActivatedRoute,
    private service: KpiDashboardService,
    private auth: AuthService,
    private host: ElementRef<HTMLElement>,
  ) {}

  ngAfterViewInit(): void {
    const shadow = this.host.nativeElement.shadowRoot;
    const racine = shadow?.querySelector<HTMLElement>('.pyr-root');
    if (!shadow || !racine) return;

    // Couleurs du thème de l'espace, appliquées avant le premier rendu puis à chaque changement de thème.
    const espace = this.router.url.split(/[/?#]/)[1];
    const theme$: Observable<string> | undefined = (this.themes as Record<string, { theme$: Observable<string> }>)[espace]?.theme$;
    this.themeSub = theme$?.subscribe(t => this.appliquerTheme(espace === 'student' && t === 'teal' ? 'turquoise' : t));

    const slug: KpiDashboardSlug = this.route.snapshot.data['dashboard'];
    this.moteur = creerMoteurDashboard(shadow, racine, this.service.transport(slug), this.libelleUtilisateur());
    this.moteur.demarrer();
  }

  ngOnDestroy(): void {
    this.themeSub?.unsubscribe();
    this.moteur?.detruire();
  }

  /** Variables CSS du thème sur l'hôte du Shadow DOM (« nuit » : couleurs du modèle), puis nouveau rendu. */
  private appliquerTheme(theme: string): void {
    const style = this.host.nativeElement.style;
    VARIABLES_THEME.forEach(v => style.removeProperty('--' + v));
    const p = PALETTES[theme];
    if (p) Object.entries(p).forEach(([v, valeur]) => style.setProperty('--' + v, valeur));
    this.moteur?.rafraichir();
  }

  /** Nom affiché dans le filigrane d'impression (« Document confidentiel — … »). */
  private libelleUtilisateur(): string {
    const u = this.auth.getUser();
    return u ? [u.prenom, u.nom].filter(Boolean).join(' ') || u.name || u.email || '' : '';
  }
}
