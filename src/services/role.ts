import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SupabaseService } from '../services/supabase';

export const roleGuard: CanActivateFn = async (route, state) => {
  const supabase = inject(SupabaseService);
  const router = inject(Router);
  
  // Leemos qué roles tienen permiso para entrar a la ruta que se está intentando abrir
  const rolesPermitidos = route.data['roles'] as string[];
  
  // Verificamos si hay una sesión activa
  const sesion = await supabase.obtenerSesion();
  if (!sesion?.user) {
    router.navigate(['/login']);
    return false;
  }

  if (!supabase.usuarioActual) {
    await supabase.getPerfilUsuario(sesion.user.id);
  }

  const miRol = supabase.rolDelUsuario; 

  if (rolesPermitidos.includes(miRol)) {   //Comprobamos si el rol coincide con los permitidos
    return true; 
  } else {
    router.navigate(['/home']);
    return false;
  }
};