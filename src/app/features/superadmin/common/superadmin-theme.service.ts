import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

/** Thèmes du menu de l'espace (« nuit » par défaut : couleurs des dashboards KPI). */
export type SuperadminTheme = 'nuit' | 'pyramide' | 'ardoise' | 'prune';

@Injectable({ providedIn: 'root' })
export class SuperadminThemeService {
  private readonly STORAGE_KEY = 'superadmin-sidebar-theme';

  theme$ = new BehaviorSubject<SuperadminTheme>(this.loadTheme());

  private loadTheme(): SuperadminTheme {
    const t = localStorage.getItem(this.STORAGE_KEY) as SuperadminTheme | null;
    return t && (["nuit","pyramide","ardoise","prune"] as string[]).includes(t) ? t : 'nuit';
  }

  setTheme(theme: SuperadminTheme): void {
    localStorage.setItem(this.STORAGE_KEY, theme);
    this.theme$.next(theme);
  }
}
