import { Component, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { entrarComoInvitado } from '../../../services/acceso';
import { SupabaseService } from '../../../services/supabase';

@Component({
  selector: 'app-bienvenida',
  standalone: true,
  templateUrl: './bienvenida.html',
  styleUrl: './bienvenida.css'
})
export class BienvenidaComponent {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private supabase = inject(SupabaseService);


  private get destino(): string {
    const volverA = this.route.snapshot.queryParamMap.get('volverA');
    return volverA && volverA.startsWith('/') && !volverA.startsWith('/bienvenida') ? volverA : '/home';
  }

  // Si en esta pestaña había una sesión abierta, se cierra
  async iniciarSesion() {
    await this.supabase.cerrarSesionLocal();
    this.router.navigate(['/login']);
  }

  async registrarse() {
    await this.supabase.cerrarSesionLocal();
    this.router.navigate(['/registro']);
  }

  async entrarComoInvitado() {
    await entrarComoInvitado(this.supabase);   // cierra la sesión que haya dejado abierta otra persona
    this.router.navigateByUrl(this.destino);
  }
}
