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
  precioCombo = this.supabase.precioComboDestacado;
  

  async ngOnInit() {
    const peliculas = await this.supabase.getPeliculas();
    const tickets = await this.supabase.getAllTicketsActivos();
    
    if (peliculas && peliculas.length > 0) {
      
      const conteoVentas: { [titulo: string]: number } = {}; //cuantas entradas de cada pelicula
      
      tickets.forEach((ticket: any) => {
        if (ticket.pelicula && !this.supabase.esSoloCandy(ticket)) {
          conteoVentas[ticket.pelicula] = (conteoVentas[ticket.pelicula] || 0) + this.supabase.contarEntradas(ticket);
        }
      });

      const peliculasOrdenadas = peliculas.sort((a, b) => {
        const ventasA = conteoVentas[a.titulo] || 0;
        const ventasB = conteoVentas[b.titulo] || 0;
        return ventasB - ventasA;
      });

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