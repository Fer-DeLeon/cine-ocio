import { Component, ElementRef, ViewChild, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { SupabaseService } from '../../../services/supabase'; 

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css'
})
export class HomeComponent implements OnInit {
  cdr = inject(ChangeDetectorRef);
  @ViewChild('carrusel') carrusel!: ElementRef;

  topPeliculas: any[] = [];
  
  supabase = inject(SupabaseService);

  async ngOnInit() {
    // 1. Traemos la cartelera completa y todos los tickets activos vendidos
    const peliculas = await this.supabase.getPeliculas();
    const tickets = await this.supabase.getAllTicketsActivos();
    
    if (peliculas && peliculas.length > 0) {
      
      // 2. Contamos cuántas entradas se vendieron por cada película
      // Esto crea un objeto tipo: { "Batman": 5, "Interstellar": 2 }
      const conteoVentas: { [titulo: string]: number } = {};
      
      tickets.forEach((ticket: any) => {
        if (ticket.pelicula) {
          conteoVentas[ticket.pelicula] = (conteoVentas[ticket.pelicula] || 0) + 1;
        }
      });

      // 3. Ordenamos el arreglo de películas de mayor a menor venta
      const peliculasOrdenadas = peliculas.sort((a, b) => {
        const ventasA = conteoVentas[a.titulo] || 0;
        const ventasB = conteoVentas[b.titulo] || 0;
        return ventasB - ventasA; // Orden descendente
      });

      // 4. Nos quedamos con las 3 primeras del ranking
      this.topPeliculas = peliculasOrdenadas.slice(0, 3);
      this.cdr.detectChanges();
    }
  }

  desplazar(direccion: number) {
    if (this.carrusel) {
      const anchoSlide = this.carrusel.nativeElement.clientWidth;
      
      this.carrusel.nativeElement.scrollBy({
        left: direccion * anchoSlide,
        behavior: 'smooth'
      });
    }
  }
}