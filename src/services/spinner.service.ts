import { Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class SpinnerService {
  cargando = signal<boolean>(false);   // Signal que controla si se muestra o no el GIF
  private peticionesActivas = 0;

  mostrar() {
    this.peticionesActivas++;
    this.cargando.set(true);
  }

  ocultar() {
    this.peticionesActivas--;
    if (this.peticionesActivas <= 0) {
      this.peticionesActivas = 0;
      this.cargando.set(false);
    }
  }
}