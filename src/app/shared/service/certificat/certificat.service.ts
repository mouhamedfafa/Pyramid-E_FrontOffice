import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import * as QRCode from 'qrcode';
import { environment } from '../../../../environments/environment';

export interface CertificatEmploye {
  id: number;
  matricule: string;
  name: string;
  prenom: string;
  nom: string;
  fonction: string;
  direction: string;
  avatar: string | null;
  entreprise_id: number;
}

export interface CertificatFormation {
  id: number;
  titre: string;
  duree_totale: number;
  niveau: string;
  image_couverture: string | null;
}

export interface CertificatFormateur {
  id: number;
  name: string;
  prenom: string;
  nom: string;
  fonction: string;
}

export interface CertificatEntreprise {
  id: number;
  nom: string;
}

export interface ModeleCertificat {
  id: number;
  entreprise_id: number;
  nom: string;
  template_html: string;
  config?: CertConfig;
  actif: boolean;
}

export interface Certificat {
  id: number;
  code_unique: string;
  employe_id: number;
  formation_id: number;
  entreprise_id: number;
  formateur_id: number;
  modele_id?: number | null;
  date_delivrance: string;
  date_expiration: string | null;
  score_final: string;
  statut: 'valide' | 'expiré' | 'révoqué';
  url_pdf: string | null;
  employe: CertificatEmploye;
  formation: CertificatFormation;
  formateur: CertificatFormateur;
  entreprise?: CertificatEntreprise;
  modele?: ModeleCertificat;
  created_at: string;
}

export interface CertConfig {
  entreprise_nom: string;
  entreprise_sous_titre: string;
  logo_url: string;
  couleur_principale: string;
  accroche: string;
  signataire_nom: string;
  signataire_role: string;
  duree_validite: string;
  show_score: boolean;
  show_duree: boolean;
  show_formateur: boolean;
  show_qr: boolean;
  show_numero: boolean;
  show_date_expiration: boolean;
  bg_couleur: string;
}

export const DEFAULT_CERT_CONFIG: CertConfig = {
  entreprise_nom: '',
  entreprise_sous_titre: 'Learning Management System',
  logo_url: '',
  couleur_principale: '#006F78',   // vert de la charte graphique
  accroche: 'a suivi et complété avec succès la formation',
  signataire_nom: '',
  signataire_role: 'Responsable RH',
  duree_validite: '1 an',
  show_score: true,
  show_duree: true,
  show_formateur: true,
  show_qr: true,
  show_numero: true,
  show_date_expiration: true,
  bg_couleur: '#FFFFFF',
};

/** Taille du certificat : A4 paysage à 96 ppp (297 × 210 mm). */
export const CERT_LARGEUR = 1123;
export const CERT_HAUTEUR = 794;

/** Or de la charte graphique : accent du certificat (vagues, nom du titulaire, sceau). */
const OR = '#D4AF37';

@Injectable({ providedIn: 'root' })
export class CertificatService {
  static readonly baseUrl = environment.apiUrl.replace(/\/api$/, '');
  private apiUrl = environment.apiUrl;

  constructor(private http: HttpClient) {}

  getCertificats(): Observable<Certificat[]> {
    return this.http.get<Certificat[]>(`${this.apiUrl}/certificats`);
  }

  /**
   * Configuration appliquée à un certificat : valeurs par défaut, puis modèle du certificat
   * (config ou template_html en JSON), puis surcharge éventuelle (modèle de l'entreprise, éditeur).
   */
  configDuCertificat(cert: Certificat | null, surcharge?: Partial<CertConfig> | null): CertConfig {
    let cfg: CertConfig = { ...DEFAULT_CERT_CONFIG };
    if (cert?.modele?.config) {
      cfg = { ...cfg, ...cert.modele.config };
    } else if (cert?.modele?.template_html) {
      try {
        const modele = JSON.parse(cert.modele.template_html);
        if (modele && typeof modele === 'object') cfg = { ...cfg, ...modele };
      } catch {
        // Modèle illisible : valeurs par défaut.
      }
    }
    if (surcharge) cfg = { ...cfg, ...surcharge };
    return cfg;
  }

  /** Adresse publique de vérification du certificat (page /verify-certificate). */
  urlVerification(code: string): string {
    return `${window.location.origin}/verify-certificate?code=${encodeURIComponent(code)}`;
  }

  /** QR code (image en data URL) menant à la page publique de vérification. */
  async qrVerification(code: string): Promise<string> {
    return QRCode.toDataURL(this.urlVerification(code), {
      margin: 1, width: 240, errorCorrectionLevel: 'M',
      color: { dark: '#0E2A2E', light: '#FFFFFF' },
    });
  }

  async downloadPdf(cert: Certificat, config?: Partial<CertConfig>): Promise<void> {
    const cfg = this.configDuCertificat(cert, config);

    // Logo converti en Base64 via le proxy de l'API, pour éviter les problèmes CORS dans html2canvas.
    if (cfg.logo_url && !cfg.logo_url.startsWith('data:')) {
      try {
        let chemin = cfg.logo_url;
        if (/^https?:\/\//.test(chemin)) {
          const m = chemin.match(/\/storage\/(.+)$/);
          if (m) chemin = m[1];
        } else if (chemin.startsWith('/storage/')) {
          chemin = chemin.substring(9);
        }
        cfg.logo_url = await this.imageToBase64(`${this.apiUrl}/certificats/logo-proxy?path=${encodeURIComponent(chemin)}`);
      } catch (err) {
        console.error('Logo du certificat indisponible, certificat généré sans logo :', err);
        cfg.logo_url = '';
      }
    }

    const qr = cfg.show_qr && cert.code_unique ? await this.qrVerification(cert.code_unique) : '';
    await this.policesChargees();

    const wrapper = document.createElement('div');
    wrapper.style.cssText = 'position:fixed;top:0;left:-20000px;z-index:-1;pointer-events:none;';
    wrapper.innerHTML = this.construireHtml(cert, cfg, qr);
    document.body.appendChild(wrapper);

    try {
      const el = wrapper.firstElementChild as HTMLElement;
      const canvas = await html2canvas(el, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: cfg.bg_couleur || '#FFFFFF',
        width: CERT_LARGEUR,
        height: CERT_HAUTEUR,
      });
      // Le certificat a les proportions de l'A4 paysage : il occupe toute la page.
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, pdf.internal.pageSize.getWidth(), pdf.internal.pageSize.getHeight());
      pdf.save(`certificat-${cert.code_unique}.pdf`);
    } finally {
      document.body.removeChild(wrapper);
    }
  }

  /** Attend Montserrat (police du certificat, comme dans la charte) avant la capture. */
  private async policesChargees(): Promise<void> {
    const fonts = (document as any).fonts;
    if (!fonts?.load) return;
    try {
      await Promise.all(['800 40px Montserrat', '700 20px Montserrat', '600 16px Montserrat', '500 14px Montserrat'].map(f => fonts.load(f)));
    } catch {
      // Police indisponible (hors ligne) : la police de secours est utilisée.
    }
  }

  private fmt(dateStr: string | null): string {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
  }

  /**
   * Convertit une image URL en Base64 pour éviter les problèmes CORS lors de la génération PDF
   * Utilise HttpClient pour contourner les problèmes CORS sur les fichiers statiques
   */
  private async imageToBase64(url: string): Promise<string> {
    const blob = await this.http.get(url, { responseType: 'blob' }).toPromise();
    if (!blob) throw new Error(`Image introuvable : ${url}`);
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = err => reject(err);
      reader.readAsDataURL(blob);
    });
  }

  /**
   * Gabarit du certificat, repris du modèle de la charte graphique (page « Administration ») :
   * titre en capitales espacées, nom du titulaire en or, cadre en équerres, vagues vert et or à droite,
   * sceau doré. Même rendu pour l'aperçu et pour le PDF. Les textes saisis sont échappés.
   */
  construireHtml(cert: Certificat, c: CertConfig, qr = ''): string {
    const e = echapper;
    const pri = /^#[0-9a-f]{6}$/i.test(c.couleur_principale) ? c.couleur_principale : '#006F78';
    const fond = /^#[0-9a-f]{3,8}$/i.test(c.bg_couleur || '') ? c.bg_couleur : '#FFFFFF';
    const nom = [cert.employe?.prenom, cert.employe?.nom].filter(Boolean).join(' ') || cert.employe?.name || '—';
    const formateur = [cert.formateur?.prenom, cert.formateur?.nom].filter(Boolean).join(' ') || cert.formateur?.name || '';
    const emetteur = c.entreprise_nom || cert.entreprise?.nom || 'Pyramide LMS';
    const titre = cert.formation?.titre || '—';
    // Le nom tient sur une ligne dans la zone blanche (environ 660 px).
    const tailleNom = Math.max(30, Math.min(56, Math.floor(660 / (0.66 * Math.max(nom.length, 1)))));
    const police = `'Montserrat','Segoe UI',Arial,sans-serif`;
    const etiquette = `font-family:${police};font-size:13px;font-weight:600;letter-spacing:3px;color:${pri};text-transform:uppercase;margin-bottom:8px;`;

    const logo = c.logo_url
      ? `<img src="${e(c.logo_url)}" alt="" style="height:44px;max-width:150px;object-fit:contain;display:block;">`
      : '';
    const details: string[] = [];
    if (c.show_score && cert.score_final) details.push(`score obtenu : <b>${e(String(cert.score_final))} %</b>`);
    if (c.show_duree && cert.formation?.duree_totale) details.push(`durée : <b>${e(String(cert.formation.duree_totale))} h</b>`);
    const validite = c.show_date_expiration && cert.date_expiration
      ? `Valide jusqu'au ${e(this.fmt(cert.date_expiration))}${c.duree_validite ? ` (${e(c.duree_validite)})` : ''}`
      : '';
    const numero = c.show_numero ? `N° ${e(cert.code_unique)}` : '';
    const signataire = (c.signataire_nom || c.signataire_role) ? `
          <div style="min-width:190px;">
            <div style="${etiquette}">Signature</div>
            <div style="height:38px;border-bottom:1.5px solid #4A5560;margin-bottom:8px;"></div>
            <div style="font-size:14px;font-weight:600;color:#0E2A2E;">${e(c.signataire_nom || '')}</div>
            <div style="font-size:12px;color:#5B6B70;">${e(c.signataire_role || '')}</div>
          </div>` : '';
    const blocFormateur = c.show_formateur && formateur ? `
          <div style="min-width:170px;">
            <div style="${etiquette}">Formateur</div>
            <div style="height:38px;"></div>
            <div style="font-size:14px;font-weight:600;color:#0E2A2E;">${e(formateur)}</div>
          </div>` : '';
    const hautCorps = 268 + Math.round(tailleNom * 1.15) + 22;
    const blocQr = qr ? `
        <div style="position:absolute;left:668px;top:${hautCorps + 6}px;text-align:center;width:112px;">
          <img src="${qr}" alt="" style="width:92px;height:92px;display:block;margin:0 auto 4px;">
          <div style="font-size:9px;line-height:1.3;color:#5B6B70;">Scannez pour vérifier<br>l'authenticité</div>
        </div>` : '';

    return `
      <div style="position:relative;width:${CERT_LARGEUR}px;height:${CERT_HAUTEUR}px;background:${fond};overflow:hidden;font-family:'Segoe UI',Arial,sans-serif;color:#0E2A2E;box-sizing:border-box;">
        <img src="${decor(pri)}" alt="" style="position:absolute;left:0;top:0;width:${CERT_LARGEUR}px;height:${CERT_HAUTEUR}px;">
        <div style="position:absolute;left:70px;top:70px;width:700px;height:200px;border-top:2px solid #4A5560;border-left:2px solid #4A5560;"></div>
        <div style="position:absolute;left:70px;top:548px;width:440px;height:176px;border-bottom:2px solid #4A5560;border-left:2px solid #4A5560;"></div>

        <div style="position:absolute;left:118px;top:104px;width:640px;">
          <div style="font-family:${police};font-size:68px;font-weight:800;letter-spacing:9px;line-height:1;color:${pri};">CERTIFICAT</div>
          <div style="font-family:${police};font-size:21px;font-weight:600;letter-spacing:6px;color:${pri};margin-top:12px;">DE RÉUSSITE</div>
        </div>

        <div style="position:absolute;left:108px;top:268px;width:690px;font-family:${police};font-size:${tailleNom}px;font-weight:800;line-height:1.15;color:${OR};white-space:nowrap;">${e(nom)}</div>

        <div style="position:absolute;left:118px;top:${hautCorps}px;width:${qr ? 520 : 640}px;">
          <div style="display:flex;align-items:center;gap:14px;margin-bottom:10px;">
            ${logo}
            <div>
              <div style="font-family:${police};font-size:14px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#0E2A2E;">${e(emetteur)}</div>
              ${c.entreprise_sous_titre ? `<div style="font-size:11px;color:#5B6B70;">${e(c.entreprise_sous_titre)}</div>` : ''}
            </div>
          </div>
          <div style="font-size:15px;line-height:1.6;color:#22363A;">
            certifie que <b style="text-transform:uppercase;">${e(nom)}</b> ${e(c.accroche || 'a suivi et complété avec succès la formation')} :
            <b style="text-transform:uppercase;">${e(titre)}</b>${details.length ? ` (${details.join(', ')})` : ''},
            et a démontré son engagement ainsi que l'acquisition des compétences visées par cette formation.
          </div>
        </div>

        <div style="position:absolute;left:118px;top:582px;display:flex;align-items:flex-start;gap:44px;">
          <div style="min-width:150px;">
            <div style="${etiquette}">Date</div>
            <div style="height:38px;display:flex;align-items:flex-end;font-size:15px;letter-spacing:1px;color:#0E2A2E;padding-bottom:8px;">${e(this.fmt(cert.date_delivrance))}</div>
          </div>
          ${signataire}
          ${blocFormateur}
        </div>
        ${blocQr}

        <div style="position:absolute;left:118px;top:742px;width:640px;font-size:11px;color:#5B6B70;">
          ${[numero, validite].filter(Boolean).join(' · ')}
        </div>
      </div>`;
  }
}

/** Échappe un texte saisi avant de l'insérer dans le gabarit HTML. */
function echapper(v: string): string {
  return String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] as string));
}

/**
 * Décor du certificat en SVG (image) : vagues vert et or à droite, filet vert clair, sceau doré
 * entouré du texte « certificat de réussite ». La couleur principale du modèle remplace le vert.
 */
function decor(pri: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CERT_LARGEUR} ${CERT_HAUTEUR}" width="${CERT_LARGEUR}" height="${CERT_HAUTEUR}">
  <defs>
    <radialGradient id="sceau" cx="38%" cy="32%" r="75%">
      <stop offset="0" stop-color="#FBEFB8"/><stop offset=".45" stop-color="#E9CB66"/><stop offset="1" stop-color="#A9821C"/>
    </radialGradient>
    <path id="arc" d="M 896 676 a 100 100 0 1 1 200 0"/>
  </defs>
  <path d="M 470 794 C 700 730 860 640 958 520 L 972 528 C 872 652 720 742 540 794 Z" fill="${pri}" opacity=".18"/>
  <path d="M 1123 0 L 1000 0 C 1086 150 1094 336 1004 476 C 902 626 762 724 560 794 L 1123 794 Z" fill="${pri}"/>
  <path d="M 860 0 L 1000 0 C 1086 150 1094 336 1004 476 C 952 556 904 598 858 630 C 960 508 994 334 944 184 C 924 118 896 56 860 0 Z" fill="${OR}"/>
  <path d="M 982 0 L 1000 0 C 1086 150 1094 336 1004 476 C 994 492 984 506 972 520 C 1066 366 1056 168 982 0 Z" fill="#A9821C" opacity=".55"/>
  <text font-family="Arial,Helvetica,sans-serif" font-size="17" letter-spacing="3" fill="#E9CB66"><textPath href="#arc" startOffset="9%">certificat de réussite</textPath></text>
  <circle cx="996" cy="676" r="66" fill="url(#sceau)"/>
  <circle cx="996" cy="676" r="54" fill="none" stroke="#7A5C0C" stroke-width="1.4" stroke-dasharray="2 4"/>
  <circle cx="996" cy="676" r="20" fill="#FFF7DA" stroke="#0E2A2E" stroke-width="1.4"/>
</svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
