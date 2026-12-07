import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { UserService } from '../../service/user/user.service';

export interface ChangementImport { champ: string; libelle: string; actuel: string; nouveau: string; }
export interface MiseAJourImport {
  line: number;
  user: { id: number; nom: string; matricule: string; email: string };
  changements: ChangementImport[];
  avertissements: string[];
}
interface ResultatMiseAJour { line: number; nom: string; ok: boolean; message: string; }

/**
 * Rapport d'import : utilisateurs du fichier déjà présents dans le système (même matricule).
 * Ils ne sont jamais recréés. Quand leurs informations diffèrent, les différences sont affichées
 * et la mise à jour n'est faite que pour les utilisateurs cochés, après confirmation.
 * Affiche aussi les avertissements des lignes créées (ex. direction introuvable).
 */
@Component({
  selector: 'app-import-utilisateurs-existants',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './import-utilisateurs-existants.component.html',
  styleUrls: ['./import-utilisateurs-existants.component.scss'],
})
export class ImportUtilisateursExistantsComponent implements OnChanges {
  /** Réponse brute de POST /users/import. */
  @Input() reponse: any;
  /** Nombre d'utilisateurs mis à jour (pour rafraîchir la liste). */
  @Output() misAJour = new EventEmitter<number>();

  propositions: MiseAJourImport[] = [];
  identiques: { line: number; user: { nom: string; matricule: string }; avertissements: string[] }[] = [];
  avertissements: { line: number; message: string }[] = [];
  peutMettreAJour = false;

  selection = new Set<number>();
  enCours = false;
  /** Décision prise (mise à jour appliquée ou refusée) : plus de sélection possible. */
  termine = false;
  bilan = '';
  erreur = '';
  private resultats = new Map<number, ResultatMiseAJour>();

  constructor(private userService: UserService) {}

  ngOnChanges(): void {
    const r = this.reponse || {};
    this.propositions    = r.mises_a_jour || [];
    this.identiques      = r.identiques || [];
    this.avertissements  = (r.warnings || []).slice().sort((a: any, b: any) => a.line - b.line);
    this.peutMettreAJour = !!r.peut_mettre_a_jour && !!r.import_id;
    this.selection       = new Set(this.propositions.map(p => p.line));
    this.resultats.clear();
    this.termine = false;
    this.bilan   = '';
    this.erreur  = '';
  }

  get toutSelectionne(): boolean {
    return this.propositions.length > 0 && this.selection.size === this.propositions.length;
  }

  basculer(ligne: number): void {
    this.selection.has(ligne) ? this.selection.delete(ligne) : this.selection.add(ligne);
  }

  basculerTout(): void {
    this.selection = this.toutSelectionne ? new Set() : new Set(this.propositions.map(p => p.line));
  }

  resultat(ligne: number): ResultatMiseAJour | undefined {
    return this.resultats.get(ligne);
  }

  appliquer(): void {
    if (!this.selection.size || this.enCours || !this.reponse?.import_id) return;
    this.enCours = true;
    this.erreur  = '';
    this.userService.appliquerMisesAJourImport(this.reponse.import_id, [...this.selection]).subscribe({
      next: (res) => {
        this.enCours = false;
        this.termine = true;
        (res?.resultats || []).forEach((r: ResultatMiseAJour) => this.resultats.set(r.line, r));
        const nonCoches = this.propositions.length - this.selection.size;
        this.bilan = (res?.message || 'Mise à jour terminée.')
          + (nonCoches > 0 ? ` ${nonCoches} utilisateur(s) non coché(s) laissé(s) inchangé(s).` : '');
        if (res?.total_mis_a_jour > 0) this.misAJour.emit(res.total_mis_a_jour);
      },
      error: (err) => {
        this.enCours = false;
        this.erreur = err?.status === 0
          ? 'Connexion au serveur impossible. Vérifiez votre connexion internet.'
          : (err?.error?.message || 'La mise à jour n\'a pas pu être effectuée. Réessayez plus tard.');
        // Proposition expirée ou déjà appliquée : il faut relancer l'import
        if (err?.status === 410) this.termine = true;
      }
    });
  }

  ignorer(): void {
    if (this.enCours) return;
    this.termine = true;
    this.bilan = 'Aucune mise à jour effectuée : les informations de ces utilisateurs restent inchangées.';
  }
}
