import { AfterViewInit, ChangeDetectorRef, Component, DoCheck, ElementRef, Input, NgZone, OnDestroy, ViewChild } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { CERT_HAUTEUR, CERT_LARGEUR, CertConfig, Certificat, CertificatService } from '../../service/certificat/certificat.service';

/**
 * Aperçu d'un certificat, identique au PDF téléchargé (même gabarit, celui de la charte graphique),
 * réduit à la largeur de son cadre.
 */
@Component({
  selector: 'app-certificat-apercu',
  standalone: true,
  template: `
    <div class="ca-cadre" #cadre [style.height.px]="hauteur">
      <div class="ca-page" [style.transform]="'scale(' + echelle + ')'" [innerHTML]="html"></div>
    </div>`,
  styles: [`
    :host { display: block; }
    .ca-cadre { position: relative; width: 100%; overflow: hidden; border-radius: 8px; border: 1px solid #E3EBEC; background: #fff; }
    .ca-page { position: absolute; top: 0; left: 0; width: ${CERT_LARGEUR}px; height: ${CERT_HAUTEUR}px; transform-origin: 0 0; }
  `],
})
export class CertificatApercuComponent implements DoCheck, AfterViewInit, OnDestroy {
  /** Certificat à afficher (un exemple dans l'éditeur de modèle). */
  @Input() certificat: Certificat | null = null;
  /** Réglages qui priment sur le modèle du certificat (modèle de l'entreprise, éditeur en cours). */
  @Input() config: Partial<CertConfig> | null = null;

  @ViewChild('cadre', { static: true }) cadre!: ElementRef<HTMLDivElement>;

  html: SafeHtml = '';
  echelle = 0.5;
  hauteur = CERT_HAUTEUR * 0.5;

  private signature = '';
  private qr = '';
  private qrCode = '';
  private observateur?: ResizeObserver;

  constructor(
    private readonly service: CertificatService,
    private readonly sanitizer: DomSanitizer,
    private readonly cdr: ChangeDetectorRef,
    private readonly zone: NgZone,
  ) {}

  // Les réglages de l'éditeur changent sans nouvel objet (ngModel) : on compare leur contenu.
  ngDoCheck(): void {
    const sig = JSON.stringify([this.certificat?.id, this.certificat?.code_unique, this.certificat?.modele?.id, this.config]);
    if (sig !== this.signature) {
      this.signature = sig;
      this.rendre();
    }
  }

  ngAfterViewInit(): void {
    this.ajuster(this.cadre.nativeElement.clientWidth);
    this.observateur = new ResizeObserver(([entree]) => this.zone.run(() => this.ajuster(entree.contentRect.width)));
    this.observateur.observe(this.cadre.nativeElement);
  }

  ngOnDestroy(): void {
    this.observateur?.disconnect();
  }

  private ajuster(largeur: number): void {
    if (!largeur) return;
    this.echelle = largeur / CERT_LARGEUR;
    this.hauteur = Math.round(CERT_HAUTEUR * this.echelle);
    this.cdr.markForCheck();
  }

  private rendre(): void {
    if (!this.certificat) { this.html = ''; return; }
    const cfg = this.service.configDuCertificat(this.certificat, this.config);
    // Logo stocké en chemin relatif (/storage/...) : adresse complète de l'API pour l'affichage.
    if (cfg.logo_url && !/^(https?:|data:|blob:)/.test(cfg.logo_url)) {
      cfg.logo_url = CertificatService.baseUrl + (cfg.logo_url.startsWith('/') ? '' : '/') + cfg.logo_url;
    }
    const code = this.certificat.code_unique;
    if (cfg.show_qr && code && this.qrCode !== code) {
      this.qrCode = code;
      this.qr = '';
      this.service.qrVerification(code).then(qr => {
        if (this.qrCode === code) { this.qr = qr; this.signature = ''; this.cdr.markForCheck(); }
      }).catch(() => { /* Aperçu sans QR code */ });
    }
    // Gabarit construit par le service : les textes saisis y sont échappés.
    this.html = this.sanitizer.bypassSecurityTrustHtml(this.service.construireHtml(this.certificat, cfg, cfg.show_qr ? this.qr : ''));
  }
}
