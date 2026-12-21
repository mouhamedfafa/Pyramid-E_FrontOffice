import { Component } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { routes } from '../../shared/service/routes/routes';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-lock-screen',
  imports: [CommonModule,FormsModule],
  templateUrl: './lock-screen.component.html',
  styleUrl: './lock-screen.component.scss'
})
export class LockScreenComponent {
routes=routes
password: boolean[] = [false]; // Add more as needed
/** Utilisateur de la session verrouillée (stocké à la connexion). */
private readonly utilisateur = (() => { try { return JSON.parse(localStorage.getItem('pyramide_user') || 'null'); } catch { return null; } })();
nomUtilisateur: string = [this.utilisateur?.prenom, this.utilisateur?.nom].filter(Boolean).join(' ') || this.utilisateur?.name || '';
initiales: string = (this.nomUtilisateur || '?').split(' ').map((m: string) => m[0]).slice(0, 2).join('').toUpperCase();
  
togglePassword(index:number): void {
  this.password[index]= !this.password[index];
}
constructor(
  private router:Router
){}
directIndex() {
  this.router.navigate([routes.instructor_dashboard]);
}
}
