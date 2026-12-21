import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export type InstructorTheme = 'nuit' | 'pyramide' | 'caramel' | 'ember' | 'slate';

@Injectable({ providedIn: 'root' })
export class InstructorThemeService {
  private readonly STORAGE_KEY = 'instructor-sidebar-theme';

  theme$ = new BehaviorSubject<InstructorTheme>(this.loadTheme());

  private loadTheme(): InstructorTheme {
    return (localStorage.getItem(this.STORAGE_KEY) as InstructorTheme) || 'nuit';
  }

  setTheme(theme: InstructorTheme): void {
    localStorage.setItem(this.STORAGE_KEY, theme);
    this.theme$.next(theme);
  }
}
