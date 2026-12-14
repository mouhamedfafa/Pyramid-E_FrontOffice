import { Component, EventEmitter, Input, Output } from '@angular/core';
import { OptionTri, TriTableau } from './tri-tableau';

/**
 * Sélecteur « Trier par » des listes affichées en cartes, avec bouton d'inversion du sens.
 *   <app-select-tri [tri]="tri" [options]="optionsTri" (trie)="rafraichir()"></app-select-tri>
 */
@Component({
  selector: 'app-select-tri',
  standalone: true,
  template: `
    <div class="sel-tri">
      <i class="isax isax-sort sel-tri__ic" aria-hidden="true"></i>
      <select class="sel-tri__select" aria-label="Trier par" [value]="tri.cle ?? ''" (change)="choisir($any($event.target).value)">
        @for (o of options; track o.cle) {
          <option [value]="o.cle" [selected]="o.cle === tri.cle">Trier par : {{ o.libelle }}</option>
        }
      </select>
      <button type="button" class="sel-tri__sens" (click)="inverser()"
              [title]="tri.sens === 'asc' ? 'Ordre croissant (cliquer pour inverser)' : 'Ordre décroissant (cliquer pour inverser)'">
        {{ tri.sens === 'asc' ? '↑' : '↓' }}
      </button>
    </div>
  `,
  styles: [`
    .sel-tri { display: inline-flex; align-items: center; gap: 6px; border: 1px solid #e2e8f0; border-radius: 8px;
               background: #fff; padding: 0 4px 0 10px; height: 36px; font-size: 13px; }
    .sel-tri__ic { color: #64748b; }
    .sel-tri__select { border: 0; background: transparent; font-size: 13px; color: #1e293b; outline: none; cursor: pointer; }
    .sel-tri__sens { border: 0; background: #f1f5f9; border-radius: 6px; width: 28px; height: 28px; cursor: pointer;
                     font-size: 14px; line-height: 1; color: #1e293b; }
    .sel-tri__sens:hover { background: #e2e8f0; }
  `],
})
export class SelectTriComponent {
  @Input({ required: true }) tri!: TriTableau<any>;
  @Input({ required: true }) options: OptionTri[] = [];
  @Output() trie = new EventEmitter<void>();

  choisir(cle: string): void {
    this.tri.choisir(cle || null);
    this.trie.emit();
  }

  inverser(): void {
    this.tri.inverser();
    this.trie.emit();
  }
}
