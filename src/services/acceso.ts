import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SupabaseService } from './supabase';

/**
 * ACCESO AL CINE
 * Antes de usar la página, la persona tiene que elegir: iniciar sesión, registrarse o entrar como invitado.
 * "Invitado" se guarda en sessionStorage: dura mientras la pestaña esté abierta,
 * así que al volver a entrar al sitio se le vuelve a preguntar.
 */
const CLAVE_INVITADO = 'cineocio_invitado';

export function entrarComoInvitado() {
  try { sessionStorage.setItem(CLAVE_INVITADO, '1'); } catch { /* navegador sin storage: no pasa nada */ }
}

export function esInvitado(): boolean {
  try { return sessionStorage.getItem(CLAVE_INVITADO) === '1'; } catch { return false; }
}

export function salirDeModoInvitado() {
  try { sessionStorage.removeItem(CLAVE_INVITADO); } catch { /* idem */ }
}

/**
 * Guard de las páginas públicas (home, cartelera, candy, películas, compra...).
 * Deja pasar si hay sesión iniciada o si eligió "invitado". Si no, lo manda a la bienvenida
 * recordando a qué página quería ir (volverA), para llevarlo ahí después de elegir.
 */
export const accesoGuard: CanActivateFn = async (route, state) => {
  const supabase = inject(SupabaseService);
  const router = inject(Router);

  if (esInvitado()) return true;

  const sesion = await supabase.obtenerSesion();
  if (sesion?.user) return true;

  return router.createUrlTree(['/bienvenida'], { queryParams: { volverA: state.url } });
};
