export type SensTri = 'asc' | 'desc';

/** Valeur d'une ligne pour une colonne triable (texte, nombre, date, booléen ; vide = toujours en fin de liste). */
export type Accesseur<T> = (ligne: T) => unknown;

export interface OptionTri {
  cle: string;
  libelle: string;
}

/**
 * Tri, côté navigateur, d'une liste affichée en tableau (en-têtes cliquables, ThTriComponent)
 * ou en cartes (sélecteur « Trier par », SelectTriComponent).
 *
 *   tri = new TriTableau<User>({ nom: u => u.nom, date: u => u.created_at }, { cle: 'date', sens: 'desc' });
 *   lignesAffichees = tri.appliquer(lignesFiltrees);
 *
 * Premier clic sur une colonne : ordre croissant ; clic suivant : décroissant, et ainsi de suite.
 * Le tri est stable : à valeur égale, l'ordre d'origine est conservé.
 */
export class TriTableau<T> {
  cle: string | null;
  sens: SensTri;

  constructor(
    private readonly accesseurs: Record<string, Accesseur<T>>,
    defaut?: { cle: string; sens: SensTri },
  ) {
    this.cle = defaut?.cle ?? null;
    this.sens = defaut?.sens ?? 'asc';
  }

  /** Clic sur un en-tête : nouvelle colonne en ordre croissant, sinon inversion du sens. */
  basculer(cle: string): void {
    if (this.cle === cle) {
      this.inverser();
    } else {
      this.cle = cle;
      this.sens = 'asc';
    }
  }

  /** Choix dans le sélecteur « Trier par » : le sens courant est conservé. */
  choisir(cle: string | null): void {
    this.cle = cle;
  }

  inverser(): void {
    this.sens = this.sens === 'asc' ? 'desc' : 'asc';
  }

  /** Copie triée de la liste (la liste reçue n'est pas modifiée). */
  appliquer(liste: readonly T[]): T[] {
    const acces = this.cle ? this.accesseurs[this.cle] : undefined;
    if (!acces) return [...liste];
    const signe = this.sens === 'asc' ? 1 : -1;

    return liste
      .map((ligne, index) => ({ ligne, index, valeur: normaliser(acces(ligne)) }))
      .sort((a, b) => comparer(a.valeur, b.valeur, signe) || a.index - b.index)
      .map(x => x.ligne);
  }
}

const DATE_ISO = /^\d{4}-\d{2}-\d{2}([ T]\d{2}:\d{2}(:\d{2})?)?/;
const DATE_FR = /^(\d{2})\/(\d{2})\/(\d{4})/;
const COLLATOR = new Intl.Collator('fr', { sensitivity: 'base', numeric: true });

/** Ramène une valeur à un nombre (dates, nombres, booléens) ou à un texte ; null si vide. */
function normaliser(v: unknown): number | string | null {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return Number.isNaN(v) ? null : v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v.getTime();

  const texte = String(v).trim();
  if (!texte) return null;
  if (DATE_ISO.test(texte)) {
    const t = Date.parse(texte.replace(' ', 'T'));
    if (!Number.isNaN(t)) return t;
  }
  const fr = DATE_FR.exec(texte);
  if (fr) return new Date(+fr[3], +fr[2] - 1, +fr[1]).getTime();
  return texte;
}

/** Valeurs vides toujours en fin de liste, quel que soit le sens ; nombres avant textes. */
function comparer(a: number | string | null, b: number | string | null, signe: number): number {
  if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1;
  if (typeof a === 'number' && typeof b === 'number') return (a - b) * signe;
  if (typeof a === 'number') return -1;
  if (typeof b === 'number') return 1;
  return COLLATOR.compare(a, b) * signe;
}

/**
 * Nom affichable d'une personne renvoyée par l'API (relation createdBy, organisateur…), sinon null.
 * Un identifiant seul (nombre) ne donne pas de nom : la colonne est alors triée en fin de liste.
 */
export function nomPersonne(p: unknown): string | null {
  if (!p || typeof p !== 'object') return null;
  const o = p as { name?: string; prenom?: string; nom?: string; email?: string };
  return o.name || [o.prenom, o.nom].filter(Boolean).join(' ') || o.email || null;
}
