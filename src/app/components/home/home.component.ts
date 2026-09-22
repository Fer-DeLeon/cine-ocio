import { Component, ElementRef, ViewChild, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { SupabaseService } from '../../../services/supabase'; // Ajustá la ruta si es necesario

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css'
})
export class HomeComponent implements OnInit {
  // Capturamos el elemento HTML que tiene la variable de plantilla #carrusel

  cdr = inject(ChangeDetectorRef);
  @ViewChild('carrusel') carrusel!: ElementRef;

  // Inicializamos el arreglo vacío. Se llenará con la base de datos.
  topPeliculas: any[] = [];
  
  supabase = inject(SupabaseService);

  async ngOnInit() {
    // Traemos las películas usando el método que ya tenías en supabase.ts
    const peliculas = await this.supabase.getPeliculas();
    
    if (peliculas && peliculas.length > 0) {
      // Como el requerimiento pide las 3 más vendidas, por ahora cortamos las primeras 3.
      // A futuro podés agregar lógica en el backend para ordenarlas por ventas reales.
      this.topPeliculas = peliculas.slice(0, 3);
      this.cdr.detectChanges();
    }
  }

  desplazar(direccion: number) {
    if (this.carrusel) {
      // Obtenemos el ancho exacto que ocupa la imagen en la pantalla actual
      const anchoSlide = this.carrusel.nativeElement.clientWidth;
      
      // Multiplicamos el ancho por 1 (derecha) o -1 (izquierda) y deslizamos suavemente
      this.carrusel.nativeElement.scrollBy({
        left: direccion * anchoSlide,
        behavior: 'smooth'
      });
    }
  }
}