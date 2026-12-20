/**
 * Ordre d'affichage des rôles, du plus haut au plus bas : même hiérarchie que le backend (User::rangRole).
 * Rôles d'entreprise : 1. Super Admin, 2. Admin (RH, IT, Entreprise), 3. Responsable RH, 4. Formateur et Manager,
 * 5. Consultant Externe, 6. Employé. Les rôles non listés (créés par une entreprise) suivent, par niveau.
 */
export const ROLE_ORDER: string[] = [
  // 1. Super Admin et équipe Pyramide (plateforme)
  'Super Admin',
  'Gestionnaire de Contenu',
  'Gestionnaire de Compte Client',
  // Groupe (Holding)
  'Superadmin Holding',
  'Super Admin Holding',
  'Super Admin RH Holding',
  'Administrateur RH Holding',
  'Admin RH Holding',
  'Responsable RH Groupe',
  // 2. Admin (RH, IT, Entreprise) : même niveau
  'Administrateur entreprise',
  'Administrateur Entreprise',
  'Direction',
  'Admin RH',
  'Administrateur RH',
  'Admin RH Entreprise',
  'Admin IT',
  'Administrateur IT',
  'DSI',
  // 3. Responsable
  'Responsable RH',
  // 4. Formateur et Manager : même niveau
  'Formateur',
  'Manager',
  // 5. Consultant Externe
  'Consultant Externe',
  'Consultant',
  // 6. Employé
  'Employé',
  'Employe',
];

export function sortRoles<T extends { name: string; role_level?: number }>(roles: T[]): T[] {
  return [...roles].sort((a, b) => {
    const ia = ROLE_ORDER.indexOf(a.name);
    const ib = ROLE_ORDER.indexOf(b.name);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    const la = a.role_level ?? 99;
    const lb = b.role_level ?? 99;
    if (la !== lb) return la - lb;
    return a.name.localeCompare(b.name, 'fr');
  });
}

export function sortRoleNames(names: string[]): string[] {
  return [...names].sort((a, b) => {
    const ia = ROLE_ORDER.indexOf(a);
    const ib = ROLE_ORDER.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b, 'fr');
  });
}
