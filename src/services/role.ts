import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SupabaseService } from '../services/supabase';

/**
 * Guard de permisos.
 * Cada ruta indica en data.permisos qué permisos habilitan la entrada (alcanza con tener UNO).
 * Los permisos de cada rol se configuran desde el Panel Admin → "Configurar permisos de roles".
 *
 * Ejemplo en app.routes.ts:
 *   canActivate: [roleGuard], data: { permisos: ['facturacion'] }
 */
export const roleGuard: CanActivateFn = async (route, state) => {
  const supabase = inject(SupabaseService);
  const router = inject(Router);

  const permisosRequeridos = (route.data['permisos'] || []) as string[];

  // Verificamos si hay una sesión activa
  const sesion = await supabase.obtenerSesion();
  if (!sesion?.user) {
    router.navigate(['/login']);
    return false;
  }

  // Traemos el perfil (y con él, los permisos de su rol) si todavía no está en memoria
  if (!supabase.usuarioActual) {
    await supabase.getPerfilUsuario(sesion.user.id);
  } else {
    await supabase.cargarPermisos();
  }

  if (supabase.tieneAlgunPermiso(permisosRequeridos)) {
    return true;
  }

  router.navigate(['/home']);
  return false;
};
