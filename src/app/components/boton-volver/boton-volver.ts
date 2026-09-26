import { Component, inject } from '@angular/core';
import { Location } from '@angular/common';

@Component({
  selector: 'app-boton-volver',
  standalone: true,
  templateUrl: './boton-volver.html',
  styleUrl: './boton-volver.css'
})
export class BotonVolverComponent {
  private location = inject(Location);

  volverAtras() {
    this.location.back();
  }
}