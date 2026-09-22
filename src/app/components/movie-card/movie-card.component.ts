import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router'; // 1. Importá el módulo de rutas

@Component({
  selector: 'app-movie-card',
  standalone: true,
  imports: [CommonModule, RouterModule], // 2. Agregalo al arreglo de imports
  templateUrl: './movie-card.component.html',
  styleUrl: './movie-card.component.css'
})
export class MovieCardComponent {
  @Input() pelicula: any; 
}