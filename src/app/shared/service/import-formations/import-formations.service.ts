import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';

/** Modèle Excel : fichier 1 (formations), fichier 2 (catalogues, parcours, sessions) ou fichier unique. */
export type ModeleImport = 'formations' | 'organisation' | 'complet';

export type FeuilleImport =
  | 'Formation' | 'Module' | 'Section'
  | 'Catalogue' | 'Formations catalogue' | 'Parcours' | 'Formations parcours' | 'Session' | 'Participants'
  | 'Fichier';

export interface OptionsImport {
  formations: boolean;
  organisation: boolean;
  complet: boolean;
  /** Formations proposées dans les listes du fichier 2 (null sans le droit organisation). */
  nb_formations: number | null;
}

export interface AnomalieImport {
  feuille: FeuilleImport;
  ligne: number | null;
  colonne: string;
  code: string;
  niveau: 'E' | 'W';
  message: string;
}

export interface StatsFeuille { lues: number; valides: number; erreurs: number; ignorees: number; avertissements: number; }

export interface RapportControle {
  import_id: string | null;
  fichier: { nom: string; taille: number };
  modele: ModeleImport;
  libelle_modele: string;
  feuilles: Exclude<FeuilleImport, 'Fichier'>[];
  executable: boolean;
  bloquant: boolean;
  stats: Partial<Record<FeuilleImport, StatsFeuille>> | null;
  issues: AnomalieImport[];
  nb_erreurs: number;
  nb_valides: number;
}

export interface CompteursImport {
  formations: number; modules: number; sections: number;
  modules_defaut: number; sections_defaut: number; ignorees: number;
  catalogues?: number; formations_catalogue?: number; parcours?: number; formations_parcours?: number;
  sessions?: number; participants?: number; notifies?: number;
}

export interface ResultatImport {
  modele: ModeleImport;
  compteurs: CompteursImport;
  correspondance: { objet: string; libelle: string; id_fichier: string; id_plateforme: number }[];
  avertissements: number;
}

interface Reponse<T> { status: boolean; data: T; }

@Injectable({ providedIn: 'root' })
export class ImportFormationsService {
  private readonly api = `${environment.apiUrl}/imports/formations`;

  constructor(private http: HttpClient) {}

  options(): Observable<OptionsImport> {
    return this.http.get<Reponse<OptionsImport>>(`${this.api}/options`).pipe(map(r => r.data));
  }

  telechargerModele(type: ModeleImport = 'formations'): Observable<Blob> {
    return this.http.get(`${this.api}/modele`, { params: { type }, responseType: 'blob' });
  }

  controler(fichier: File): Observable<RapportControle> {
    const corps = new FormData();
    corps.append('fichier', fichier);
    return this.http.post<Reponse<RapportControle>>(`${this.api}/controle`, corps).pipe(map(r => r.data));
  }

  executer(importId: string, onlyValid: boolean, notifier = false): Observable<ResultatImport> {
    return this.http.post<Reponse<ResultatImport>>(`${this.api}/${importId}/executer`, { only_valid: onlyValid, notifier })
      .pipe(map(r => r.data));
  }
}
