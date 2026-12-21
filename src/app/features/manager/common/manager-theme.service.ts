import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

/** Thèmes du menu de l'espace (« nuit » par défaut : couleurs des dashboards KPI). */
export type ManagerTheme = 'nuit' | 'pyramide' | 'indigo' | 'prune';

@Injectable({ providedIn: 'root' })
export class ManagerThemeService {
  private readonly STORAGE_KEY = 'manager-sidebar-theme';

  theme$ = new BehaviorSubject<ManagerTheme>(this.loadTheme());

  private loadTheme(): ManagerTheme {
    const t = localStorage.getItem(this.STORAGE_KEY) as ManagerTheme | null;
    return t && (["nuit","pyramide","indigo","prune"] as string[]).includes(t) ? t : 'nuit';
  }

  setTheme(theme: ManagerTheme): void {
    localStorage.setItem(this.STORAGE_KEY, theme);
    this.theme$.next(theme);
  }
}
