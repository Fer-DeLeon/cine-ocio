import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SupabaseService } from './supabase';

const CLAVE_INVITADO = 'cineocio_invitado';

export async function entrarComoInvitado(supabase: SupabaseService) {
  await supabase.cerrarSesionLocal();
  try { sessionStorage.setItem(CLAVE_INVITADO, '1'); } catch { }
}

export function esInvitado(): boolean {
  try { return sessionStorage.getItem(CLAVE_INVITADO) === '1'; } catch { return false; }
}

export function salirDeModoInvitado() {
  try { sessionStorage.removeItem(CLAVE_INVITADO); } catch { }
}

export const accesoGuard: CanActivateFn = async (route, state) => {
  const supabase = inject(SupabaseService);
  const router = inject(Router);

  if (esInvitado()) return true;

  const sesion = await supabase.obtenerSesion();
  if (sesion?.user) return true;

  return router.createUrlTree(['/bienvenida'], { queryParams: { volverA: state.url } });
};
