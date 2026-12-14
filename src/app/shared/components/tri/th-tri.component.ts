import { Component, EventEmitter, Input, Output } from '@angular/core';
import { TriTableau } from './tri-tableau';

/**
 * En-tête de colonne triable : <th appTri="nom" [tri]="tri" (trie)="rafraichir()">Nom</th>
 * Clic (ou Entrée) : trie la colonne, puis inverse le sens ; `trie` prévient la liste pour qu'elle se réaffiche.
 */
@Component({
  selector: 'th[appTri]',
  standalone: true,
  template: `<span class="th-tri"><ng-content></ng-content><span class="th-tri__icone" aria-hidden="true">{{ icone }}</span></span>`,
  styles: [`
    :host { cursor: pointer; user-select: none; }
    :host:hover .th-tri__icone, :host:focus-visible .th-tri__icone { opacity: .8; }
    :host(.th-tri--actif) .th-tri__icone { opacity: 1; }
    .th-tri { display: inline-flex; align-items: center; gap: 4px; }
    .th-tri__icone { font-size: .85em; line-height: 1; opacity: .3; }
  `],
  host: {
    tabindex: '0',
    '[class.th-tri--actif]': 'actif',
    '[attr.aria-sort]': 'ariaSort',
    '[attr.title]': 'titre',
    '(click)': 'trier()',
    '(keydown.enter)': 'trier()',
  },
})
export class ThTriComponent {
  @Input({ required: true }) appTri!: string;
  @Input({ required: true }) tri!: TriTableau<any>;
  @Output() trie = new EventEmitter<void>();

  get actif(): boolean {
    return this.tri?.cle === this.appTri;
  }

  get icone(): string {
    return !this.actif ? '↕' : this.tri.sens === 'asc' ? '↑' : '↓';
  }

  get ariaSort(): string {
    return !this.actif ? 'none' : this.tri.sens === 'asc' ? 'ascending' : 'descending';
  }

  get titre(): string {
    return this.actif && this.tri.sens === 'asc' ? 'Trier par ordre décroissant' : 'Trier par ordre croissant';
  }

  trier(): void {
    this.tri.basculer(this.appTri);
    this.trie.emit();
  }
}
