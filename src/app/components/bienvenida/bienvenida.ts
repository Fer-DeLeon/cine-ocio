import { Component, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { entrarComoInvitado } from '../../../services/acceso';

@Component({
  selector: 'app-bienvenida',
  standalone: true,
  templateUrl: './bienvenida.html',
  styleUrl: './bienvenida.css'
})
export class BienvenidaComponent {
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  /** Página a la que quería ir antes de pasar por la bienvenida (por defecto, el home). */
  private get destino(): string {
    const volverA = this.route.snapshot.queryParamMap.get('volverA');
    return volverA && volverA.startsWith('/') && !volverA.startsWith('/bienvenida') ? volverA : '/home';
  }

  iniciarSesion() {
    this.router.navigate(['/login']);
  }

  registrarse() {
    this.router.navigate(['/registro']);
  }

  entrarComoInvitado() {
    entrarComoInvitado();
    this.router.navigateByUrl(this.destino);
  }
}
