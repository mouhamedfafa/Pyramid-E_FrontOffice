import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export type AdminrhTheme = 'nuit' | 'pyramide' | 'navy' | 'teal' | 'plum';

@Injectable({ providedIn: 'root' })
export class AdminrhThemeService {
  private readonly STORAGE_KEY = 'adminrh-sidebar-theme';

  theme$ = new BehaviorSubject<AdminrhTheme>(this.loadTheme());

  private loadTheme(): AdminrhTheme {
    return (localStorage.getItem(this.STORAGE_KEY) as AdminrhTheme) || 'nuit';
  }

  setTheme(theme: AdminrhTheme): void {
    localStorage.setItem(this.STORAGE_KEY, theme);
    this.theme$.next(theme);
  }
}
