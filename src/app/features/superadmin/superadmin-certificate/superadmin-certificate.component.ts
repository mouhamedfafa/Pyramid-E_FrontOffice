import { messageErreurApi } from '../../../shared/utils/erreur-api.utils';
import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { CertificatService, Certificat } from '../../../shared/service/certificat/certificat.service';
import { httpErrorMessage } from '../../../shared/utils/http-error.utils';
import { environment } from '../../../../environments/environment';
import { TriTableau, OptionTri, nomPersonne } from '../../../shared/components/tri/tri-tableau';
import { ThTriComponent } from '../../../shared/components/tri/th-tri.component';
import { SelectTriComponent } from '../../../shared/components/tri/select-tri.component';
import { CertificatApercuComponent } from '../../../shared/components/certificat-apercu/certificat-apercu.component';

@Component({
  selector: 'app-superadmin-certificate',
  imports: [CertificatApercuComponent, CommonModule, FormsModule, ThTriComponent, SelectTriComponent],
  templateUrl: './superadmin-certificate.component.html',
  styleUrl: './superadmin-certificate.component.scss'
})
export class SuperadminCertificateComponent implements OnInit {
  certificates: Certificat[] = [];
  filteredCertificates: Certificat[] = [];

  // Tri : en-têtes de colonnes et « Trier par »
  readonly tri = new TriTableau<Certificat>({
    delivrance: c => c.date_delivrance,
    // Créé par : utilisateur qui a délivré le certificat ; délivré automatiquement = sans créateur (en fin de liste)
    createur:   c => nomPersonne((c as any).created_by),
    employe:    c => nomPersonne(c.employe),
    formation:  c => c.formation?.titre,
    entreprise: c => c.entreprise?.nom,
    score:      c => c.score_final,
    expiration: c => c.date_expiration,
    statut:     c => c.statut,
  }, { cle: 'delivrance', sens: 'desc' });
  readonly optionsTri: OptionTri[] = [
    { cle: 'delivrance', libelle: 'Date de délivrance' }, { cle: 'createur', libelle: 'Créé par' },
    { cle: 'employe', libelle: 'Employé' },
    { cle: 'formation', libelle: 'Formation' }, { cle: 'entreprise', libelle: 'Entreprise' }, { cle: 'score', libelle: 'Score' },
    { cle: 'expiration', libelle: 'Expiration' }, { cle: 'statut', libelle: 'Statut' },
  ];
  loading = false;
  error = '';
  selectedCertificate: Certificat | null = null;

  searchTerm = '';
  selectedStatus = '';
  selectedEntreprise = '';

  currentPage = 1;
  itemsPerPage = 10;

  private apiUrl = environment.apiUrl;

  constructor(private http: HttpClient, private certService: CertificatService) {}

  ngOnInit(): void { this.loadCertificates(); }

  loadCertificates(): void {
    this.loading = true;
    this.error = '';
    this.http.get<Certificat[]>(`${this.apiUrl}/certificats`).subscribe({
      next: (data) => { this.certificates = data; this.applyFilters(); this.loading = false; },
      error: (err: any) => { this.error = httpErrorMessage(err, 'Impossible de charger les certificats.'); this.loading = false; }
    });
  }

  applyFilters(): void {
    this.filteredCertificates = this.certificates.filter(c => {
      const q = this.searchTerm.toLowerCase();
      const matchSearch = !q
        || c.code_unique.toLowerCase().includes(q)
        || c.employe?.name?.toLowerCase().includes(q)
        || c.formation?.titre?.toLowerCase().includes(q);
      const matchStatus = !this.selectedStatus || c.statut === this.selectedStatus;
      const matchEnt = !this.selectedEntreprise || c.entreprise_id.toString() === this.selectedEntreprise;
      return matchSearch && matchStatus && matchEnt;
    });
    this.filteredCertificates = this.tri.appliquer(this.filteredCertificates);
    this.currentPage = 1;
  }

  trier(): void {
    this.filteredCertificates = this.tri.appliquer(this.filteredCertificates);
    this.currentPage = 1;
  }

  get totalPages(): number { return Math.ceil(this.filteredCertificates.length / this.itemsPerPage); }

  getPaginatedCertificates(): Certificat[] {
    const s = (this.currentPage - 1) * this.itemsPerPage;
    return this.filteredCertificates.slice(s, s + this.itemsPerPage);
  }

  goToPage(page: number): void {
    if (page >= 1 && page <= this.totalPages) this.currentPage = page;
  }

  get pages(): number[] {
    const total = this.totalPages;
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    const p = this.currentPage;
    const pages: number[] = [1];
    if (p > 3) pages.push(-1);
    for (let i = Math.max(2, p - 1); i <= Math.min(total - 1, p + 1); i++) pages.push(i);
    if (p < total - 2) pages.push(-1);
    pages.push(total);
    return pages;
  }

  openDetails(cert: Certificat): void {
    this.selectedCertificate = cert;
    setTimeout(() => {
      const el = document.getElementById('sa_cert_details_modal');
      if (el) new (window as any).bootstrap.Modal(el).show();
    }, 50);
  }

  downloading = false;

  downloadPdf(cert: Certificat): void {
    if (this.downloading) return;
    this.downloading = true;
    this.certService.downloadPdf(cert).finally(() => { this.downloading = false; });
  }

  getUniqueEntreprises(): Array<{ id: number; nom: string }> {
    const map = new Map<number, string>();
    this.certificates.forEach(c => {
      if (c.entreprise_id && c.entreprise?.nom) map.set(c.entreprise_id, c.entreprise.nom);
    });
    return Array.from(map.entries()).map(([id, nom]) => ({ id, nom }));
  }

  updateStatus(id: number, statut: Certificat['statut']): void {
    this.http.put(`${this.apiUrl}/certificats/${id}`, { statut }).subscribe({
      next: () => {
        const i = this.certificates.findIndex(c => c.id === id);
        if (i !== -1) { this.certificates[i].statut = statut; this.applyFilters(); }
        if (this.selectedCertificate?.id === id) this.selectedCertificate.statut = statut;
      },
      error: (err: any) => { this.error = messageErreurApi(err, 'Erreur lors de la mise à jour du statut.'); }
    });
  }

  revoke(cert: Certificat): void {
    if (confirm(`Révoquer le certificat ${cert.code_unique} ?`)) this.updateStatus(cert.id, 'révoqué' as Certificat['statut']);
  }

  reactivate(cert: Certificat): void {
    if (confirm(`Réactiver le certificat ${cert.code_unique} ?`)) this.updateStatus(cert.id, 'valide' as Certificat['statut']);
  }

  delete(cert: Certificat): void {
    if (!confirm(`Supprimer définitivement ${cert.code_unique} ?`)) return;
    this.http.delete(`${this.apiUrl}/certificats/${cert.id}`).subscribe({
      next: () => { this.certificates = this.certificates.filter(c => c.id !== cert.id); this.applyFilters(); },
      error: (err: any) => { this.error = messageErreurApi(err, 'Erreur lors de la suppression.'); }
    });
  }

  getInitials(name: string): string {
    return name?.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase() || '?';
  }

  avatarColors = ['#E5F1F2,#00565D', '#E1F5EE,#085041', '#EEF6F6,#006F78', '#FAEEDA,#633806', '#F1EFE8,#444441'];
  getAvatarStyle(id: number): { bg: string; color: string } {
    const pair = this.avatarColors[id % this.avatarColors.length].split(',');
    return { bg: pair[0], color: pair[1] };
  }

  getScoreColor(score: string | null): string {
    if (!score) return '#6C757D';
    const n = parseFloat(score);
    if (n >= 80) return '#059669';
    if (n >= 60) return '#D97706';
    return '#DC3545';
  }

  isExpiringSoon(cert: Certificat): boolean {
    if (!cert.date_expiration) return false;
    const days = (new Date(cert.date_expiration).getTime() - Date.now()) / 86400000;
    return days > 0 && days <= 60;
  }

  parseFloat(v: string): number { return parseFloat(v); }

  get totalValides(): number { return this.certificates.filter(c => c.statut === 'valide').length; }
  get totalExpires(): number { return this.certificates.filter(c => c.statut === 'expiré').length; }
  get totalRevoques(): number { return this.certificates.filter(c => c.statut === 'révoqué').length; }
}
