import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SupabaseService } from '../services/supabase';

export const roleGuard: CanActivateFn = async (route, state) => {
  const supabase = inject(SupabaseService);
  const router = inject(Router);
  
  // 1. Leemos qué roles tienen permiso para entrar a la ruta que se está intentando abrir
  const rolesPermitidos = route.data['roles'] as string[];
  
  // 2. Verificamos si hay una sesión activa en Supabase
  const sesion = await supabase.obtenerSesion();
  if (!sesion?.user) {
    router.navigate(['/login']);
    return false;
  }

  // 3. Si el usuario recargó la página y el perfil no está en memoria, lo vamos a buscar
  if (!supabase.usuarioActual) {
    await supabase.getPerfilUsuario(sesion.user.id);
  }

  // 4. Usamos tu getter para saber el rol
  const miRol = supabase.rolDelUsuario; // 'admin', 'empleado' o 'cliente'

  // 5. Comprobamos si su rol coincide con los permitidos
  if (rolesPermitidos.includes(miRol)) {
    return true; // Pasa sin problemas
  } else {
    // Si es un cliente queriendo entrar a /admin, lo pateamos al home
    router.navigate(['/home']);
    return false;
  }
};