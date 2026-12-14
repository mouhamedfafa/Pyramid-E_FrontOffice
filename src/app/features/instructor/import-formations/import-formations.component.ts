import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { routes } from '../../../shared/service/routes/routes';
import {
  AnomalieImport, FeuilleImport, ImportFormationsService, ModeleImport, OptionsImport, RapportControle, ResultatImport,
} from '../../../shared/service/import-formations/import-formations.service';

type Etape = 1 | 2 | 3 | 4;
/** Choix de l'utilisateur : option 1 (fichier unique) ou option 2 (deux fichiers). */
type Mode = 'unique' | 'deux';
type Feuille = Exclude<FeuilleImport, 'Fichier'>;

const FEUILLES: Record<Feuille, { icone: string; objet: string }> = {
  'Formation': { icone: 'isax-book', objet: 'formations' },
  'Module': { icone: 'isax-element-4', objet: 'modules' },
  'Section': { icone: 'isax-document-text', objet: 'sections' },
  'Catalogue': { icone: 'isax-category', objet: 'catalogues' },
  'Formations catalogue': { icone: 'isax-link', objet: 'formations ajoutées aux catalogues' },
  'Parcours': { icone: 'isax-routing', objet: 'parcours' },
  'Formations parcours': { icone: 'isax-link', objet: 'formations ajoutées aux parcours' },
  'Session': { icone: 'isax-calendar-1', objet: 'sessions' },
  'Participants': { icone: 'isax-people', objet: 'participants inscrits' },
};

const FEUILLES_MODELE: Record<ModeleImport, Feuille[]> = {
  formations: ['Formation', 'Module', 'Section'],
  organisation: ['Catalogue', 'Formations catalogue', 'Parcours', 'Formations parcours', 'Session', 'Participants'],
  complet: ['Formation', 'Module', 'Section', 'Catalogue', 'Formations catalogue', 'Parcours', 'Formations parcours', 'Session', 'Participants'],
};

const LIBELLES_MODELE: Record<ModeleImport, string> = {
  formations: 'Fichier 1 — Formations',
  organisation: 'Fichier 2 — Catalogues, parcours et sessions',
  complet: 'Fichier unique',
};

const NOMS_FICHIER: Record<ModeleImport, string> = {
  formations: 'Pyramide_Import_Formations.xlsx',
  organisation: 'Pyramide_Import_Catalogues_Parcours_Sessions.xlsx',
  complet: 'Pyramide_Import_Complet.xlsx',
};

/**
 * Import de données : Fichier → Contrôle → Confirmation → Résultat.
 * Même écran dans l'espace Admin RH (/adminrh/adminrh-import) et dans l'espace Formateur (/instructor/import-formations).
 * Selon les droits : fichier 1 (formations), fichier 2 (catalogues, parcours, sessions), ou au choix
 * option 1 « fichier unique » / option 2 « deux fichiers ». Le modèle déposé est reconnu par le serveur.
 */
@Component({
  selector: 'app-import-formations',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './import-formations.component.html',
  styleUrl: './import-formations.component.scss',
})
export class ImportFormationsComponent implements OnInit {
  readonly routes = routes;
  readonly etapes = ['Fichier', 'Contrôle', 'Confirmation', 'Résultat'];
  readonly feuillesModele = FEUILLES_MODELE;
  readonly libellesModele = LIBELLES_MODELE;
  private readonly TAILLE_MAX = 10 * 1024 * 1024;

  /** Écran ouvert depuis l'espace Admin RH (liens de fin vers catalogues, parcours, sessions). */
  readonly espaceRh: boolean;

  options: OptionsImport | null = null;
  erreurOptions = '';
  mode: Mode = 'deux';

  etape: Etape = 1;
  survol = false;
  erreurFichier = '';
  telechargement: ModeleImport | null = null;

  controleEnCours = false;
  rapport: RapportControle | null = null;
  filtreFeuille: FeuilleImport | 'toutes' = 'toutes';
  filtreNiveau: 'tout' | 'E' | 'W' = 'tout';
  seulementValides = false;

  confirmation = false;
  notifier = false;
  importEnCours = false;
  erreurImport = '';
  relancePossible = false;
  resultat: ResultatImport | null = null;

  constructor(private service: ImportFormationsService, router: Router) {
    this.espaceRh = router.url.startsWith('/adminrh');
  }

  ngOnInit(): void {
    this.service.options().subscribe({
      next: o => {
        this.options = o;
        this.mode = 'deux';
      },
      error: () => {
        this.erreurOptions = 'Impossible de charger vos options d\'import pour le moment. Rechargez la page.';
      },
    });
  }

  // ── Étape 1 : choix et modèles ──

  /** Choix « fichier unique / deux fichiers » : proposé à tout profil autorisé à importer (le serveur ouvre les trois modèles). */
  get choixVisible(): boolean {
    return !!this.options?.organisation;
  }

  readonly titre = 'Import de données';

  get sousTitre(): string {
    const o = this.options;
    if (o?.formations && o?.organisation) return 'Formations, catalogues, parcours et sessions : en un seul fichier ou en deux.';
    if (o?.organisation) return 'Catalogues, parcours et sessions, reliés à vos formations.';
    return 'Formations, modules et sections en un seul classeur Excel.';
  }

  choisir(mode: Mode): void {
    if (mode === 'unique' && !this.options?.complet) return;
    this.mode = mode;
    this.erreurFichier = '';
  }

  telechargerModele(type: ModeleImport): void {
    this.telechargement = type;
    this.erreurFichier = '';
    this.service.telechargerModele(type).subscribe({
      next: blob => { this.enregistrer(blob, NOMS_FICHIER[type]); this.telechargement = null; },
      error: err => {
        this.telechargement = null;
        this.lireErreurBlob(err, 'Téléchargement du modèle impossible pour le moment.');
      },
    });
  }

  surDepot(e: DragEvent): void {
    e.preventDefault();
    this.survol = false;
    const f = e.dataTransfer?.files?.[0];
    if (f) this.prendre(f);
  }

  surChoix(e: Event): void {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (f) this.prendre(f);
  }

  private prendre(f: File): void {
    const ext = (f.name.split('.').pop() || '').toLowerCase();
    this.erreurFichier =
      ext === 'xlsm' ? 'Les fichiers avec macros (.xlsm) sont refusés. Enregistrez le classeur au format .xlsx.'
      : ext !== 'xlsx' ? 'Format non pris en charge : utilisez le modèle Excel (.xlsx).'
      : f.size > this.TAILLE_MAX ? 'Fichier trop volumineux (10 Mo maximum).'
      : '';
    if (this.erreurFichier) return;

    this.rapport = null;
    this.controleEnCours = true;
    this.aller(2);
    this.service.controler(f).subscribe({
      next: r => {
        this.rapport = r;
        this.filtreFeuille = 'toutes';
        this.filtreNiveau = 'tout';
        this.seulementValides = false;
        this.notifier = false;
        this.controleEnCours = false;
      },
      error: err => {
        this.controleEnCours = false;
        this.erreurFichier = err?.error?.message || err?.error?.errors?.fichier?.[0] || 'Contrôle impossible pour le moment. Réessayez.';
        this.aller(1);
      },
    });
  }

  // ── Étape 2 : rapport ──

  /** Le fichier déposé ne correspond pas à l'option choisie : il est contrôlé selon son vrai modèle. */
  get messageModele(): string {
    const r = this.rapport;
    if (!r || !this.choixVisible) return '';
    if (this.mode === 'unique' && r.modele !== 'complet') {
      return `Ce fichier est le modèle « ${r.libelle_modele} », et non « Fichier unique ». Il est contrôlé comme ${r.modele === 'formations' ? 'un fichier 1' : 'un fichier 2'}.`;
    }
    if (this.mode === 'deux' && r.modele === 'complet') {
      return 'Ce fichier est le modèle « Fichier unique », et non l\'un des deux fichiers. Il est contrôlé comme un fichier unique.';
    }
    return '';
  }

  get feuillesRapport(): Feuille[] {
    return this.rapport?.feuilles ?? [];
  }

  icone(f: Feuille): string { return FEUILLES[f].icone; }
  objet(f: Feuille): string { return FEUILLES[f].objet; }

  get anomalies(): AnomalieImport[] {
    return (this.rapport?.issues ?? []).filter(i =>
      (this.filtreFeuille === 'toutes' || i.feuille === this.filtreFeuille) &&
      (this.filtreNiveau === 'tout' || i.niveau === this.filtreNiveau));
  }

  compte(feuille: FeuilleImport, niveau: 'E' | 'W'): number {
    return (this.rapport?.issues ?? []).filter(i => i.feuille === feuille && i.niveau === niveau).length;
  }

  stat(f: Feuille, cle: 'lues' | 'valides' | 'erreurs' | 'ignorees' | 'avertissements'): number {
    return this.rapport?.stats?.[f]?.[cle] ?? 0;
  }

  get totaux() {
    const somme = (k: 'lues' | 'valides' | 'erreurs') => this.feuillesRapport.reduce((t, f) => t + this.stat(f, k), 0);
    const issues = this.rapport?.issues ?? [];
    return {
      lues: somme('lues'),
      valides: somme('valides'),
      lignesEnErreur: somme('erreurs'),
      avertissements: issues.filter(i => i.niveau === 'W').length,
      erreurs: issues.filter(i => i.niveau === 'E').length,
    };
  }

  /** « Prêts à importer : 3 formations, 2 catalogues… » */
  get resumeControle(): string {
    const objets: [Feuille, string, string][] = [
      ['Formation', 'formation', 'formations'], ['Module', 'module', 'modules'], ['Section', 'section', 'sections'],
      ['Catalogue', 'catalogue', 'catalogues'], ['Parcours', 'parcours', 'parcours'],
      ['Session', 'session', 'sessions'], ['Participants', 'participant', 'participants'],
    ];
    const prets = objets
      .filter(([f]) => this.feuillesRapport.includes(f) && this.stat(f, 'valides') > 0)
      .map(([f, un, plusieurs]) => this.pluriel(this.stat(f, 'valides'), un, plusieurs));
    const t = this.totaux;
    return 'Contrôle terminé. '
      + (prets.length ? `Prêts à importer : ${prets.join(', ')}. ` : 'Aucune ligne prête à importer. ')
      + `${this.pluriel(t.lignesEnErreur, 'ligne en erreur', 'lignes en erreur')}, ${this.pluriel(t.avertissements, 'avertissement', 'avertissements')}. `
      + 'Rien n\'a encore été enregistré.';
  }

  get peutContinuer(): boolean {
    const r = this.rapport;
    return !!r && r.executable && (r.nb_erreurs === 0 || this.seulementValides);
  }

  exporterRapport(): void {
    const lignes = (this.rapport?.issues ?? []).map(i =>
      [i.feuille, i.ligne ?? '', i.colonne, i.niveau === 'E' ? 'Erreur' : 'Avertissement', i.code, i.message]);
    this.csv('rapport_controle.csv', ['Feuille', 'Ligne', 'Colonne', 'Niveau', 'Code', 'Message'], lignes);
  }

  // ── Étapes 3 et 4 ──

  /** Participants à inscrire : la case « prévenir par e-mail » n'a de sens qu'avec eux. */
  get participantsAInscrire(): number {
    return this.stat('Participants', 'valides');
  }

  lancer(): void {
    const id = this.rapport?.import_id;
    if (!id || !this.confirmation) return;
    this.importEnCours = true;
    this.erreurImport = '';
    this.relancePossible = false;
    this.resultat = null;
    this.aller(4);
    this.service.executer(id, this.seulementValides, this.notifier && this.participantsAInscrire > 0).subscribe({
      next: r => { this.resultat = r; this.importEnCours = false; },
      error: err => {
        this.importEnCours = false;
        // Erreur technique : tout a été annulé côté serveur, le même import peut être relancé
        this.relancePossible = err?.status === 500;
        this.erreurImport = err?.status === 409
          ? 'Cet import a déjà été exécuté.'
          : err?.error?.message || 'L\'import a été interrompu et entièrement annulé : aucune donnée n\'a été enregistrée. Vous pouvez relancer l\'import avec le même fichier.';
      },
    });
  }

  get ecritureEnCours(): string {
    const m = this.rapport?.modele;
    if (m === 'organisation') return 'Écriture dans l\'ordre : catalogues, parcours, sessions, puis participants.';
    if (m === 'complet') return 'Écriture dans l\'ordre : formations, modules, sections, puis catalogues, parcours, sessions et participants.';
    return 'Écriture dans l\'ordre : formations, modules, sections.';
  }

  /** « Import terminé : 3 formations, 2 catalogues, 1 parcours, 4 sessions et 35 participants ajoutés. » */
  get resumeResultat(): string {
    const c = this.resultat?.compteurs;
    if (!c) return '';
    const elements = [
      c.formations ? this.pluriel(c.formations, 'formation', 'formations') : '',
      c.modules ? this.pluriel(c.modules, 'module', 'modules') : '',
      c.sections ? this.pluriel(c.sections, 'section', 'sections') : '',
      c.catalogues ? this.pluriel(c.catalogues, 'catalogue', 'catalogues') : '',
      c.parcours ? this.pluriel(c.parcours, 'parcours', 'parcours') : '',
      c.sessions ? this.pluriel(c.sessions, 'session', 'sessions') : '',
      c.participants ? this.pluriel(c.participants, 'participant', 'participants') : '',
    ].filter(Boolean);
    if (!elements.length) return 'Import terminé : aucun élément ajouté.';
    const liste = elements.length > 1 ? elements.slice(0, -1).join(', ') + ' et ' + elements[elements.length - 1] : elements[0];
    return `Import terminé : ${liste} ajoutés.`;
  }

  get messageEmails(): string {
    const c = this.resultat?.compteurs;
    if (!c?.participants) return '';
    if (!c.notifies) return 'Aucun e-mail n\'a été envoyé.';
    return c.notifies === 1 ? 'Le participant a été prévenu par e-mail.' : `Les ${c.notifies} participants ont été prévenus par e-mail.`;
  }

  /** Option 2 : après le fichier 1, inviter à passer au fichier 2. */
  get etapeSuivanteFichier2(): boolean {
    return this.resultat?.modele === 'formations' && !!this.options?.organisation && this.mode === 'deux';
  }

  get lienFormations(): string {
    return this.espaceRh ? routes.adminrhCourse : routes.instructorCourseGrid;
  }

  get lienSessions(): string {
    return this.espaceRh ? routes.adminrhSession : routes.instructorSession;
  }

  exporterCorrespondance(): void {
    const lignes = (this.resultat?.correspondance ?? []).map(c => [c.objet, c.libelle, c.id_fichier, c.id_plateforme]);
    this.csv('correspondance_id.csv', ['Objet', 'Libellé', 'ID du fichier', 'ID plateforme'], lignes);
  }

  recommencer(): void {
    this.rapport = null;
    this.resultat = null;
    this.confirmation = false;
    this.notifier = false;
    this.seulementValides = false;
    this.erreurFichier = '';
    this.erreurImport = '';
    this.relancePossible = false;
    this.aller(1);
  }

  aller(e: Etape): void {
    this.etape = e;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  taille(octets: number): string {
    return octets >= 1024 * 1024 ? (octets / 1024 / 1024).toFixed(1) + ' Mo' : Math.max(1, Math.round(octets / 1024)) + ' Ko';
  }

  pluriel(n: number, un: string, plusieurs: string): string {
    return `${n} ${n > 1 ? plusieurs : un}`;
  }

  // ── Fichiers ──

  /** Le refus d'un téléchargement arrive en Blob : on en extrait le message du serveur. */
  private lireErreurBlob(err: any, defaut: string): void {
    const corps = err?.error;
    if (corps instanceof Blob) {
      corps.text().then(t => {
        try { this.erreurFichier = JSON.parse(t)?.message || defaut; } catch { this.erreurFichier = defaut; }
      }).catch(() => this.erreurFichier = defaut);
    } else {
      this.erreurFichier = corps?.message || defaut;
    }
  }

  private csv(nom: string, entetes: string[], lignes: (string | number)[][]): void {
    const echapper = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const contenu = [entetes, ...lignes].map(l => l.map(echapper).join(';')).join('\n');
    this.enregistrer(new Blob(['﻿' + contenu], { type: 'text/csv;charset=utf-8' }), nom);
  }

  private enregistrer(blob: Blob, nom: string): void {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = nom;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
}
