import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SupabaseService } from '../services/supabase';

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

  // Rutas exclusivas del Administrador General (ej: el log de actividad)
  if (route.data['soloAdmin']) {
    if (supabase.rolDelUsuario === 'admin') return true;
    router.navigate(['/home']);
    return false;
  }

  if (supabase.tieneAlgunPermiso(permisosRequeridos)) {
    return true;
  }

  router.navigate(['/home']);
  return false;
};
