import { Injectable } from '@angular/core';
import { CanActivate, ActivatedRouteSnapshot, Router } from '@angular/router';
import { PermissionService } from '../shared/service/permission/permission.service';

@Injectable({
  providedIn: 'root'
})
export class PermissionGuard implements CanActivate {

  constructor(
    private permissionService: PermissionService,
    private router: Router
  ) {}

  /** data.permission : une permission, ou une liste dont l'une suffit. */
  canActivate(route: ActivatedRouteSnapshot): boolean {
    const requiredPermission = route.data['permission'] as string | string[] | undefined;

    if (!requiredPermission || (Array.isArray(requiredPermission) && !requiredPermission.length)) {
      return true;
    }

    const permissions = Array.isArray(requiredPermission) ? requiredPermission : [requiredPermission];
    if (permissions.some(p => this.permissionService.hasPermission(p))) {
      return true;
    }

    // Rediriger vers une page d'erreur ou dashboard si pas de permission
    this.router.navigate(['/unauthorized']);
    return false;
  }
}