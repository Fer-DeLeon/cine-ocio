import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { SupabaseService } from '../../../services/supabase';
import { BotonVolverComponent } from '../boton-volver/boton-volver';

@Component({
  selector: 'app-panel-admin',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, BotonVolverComponent],
  templateUrl: './panel-admin.html',
  styleUrl: './panel-admin.css'
})
export class PanelAdminComponent {
  // --- SERVICIOS INYECTADOS ---
  http = inject(HttpClient);
  supabase = inject(SupabaseService);

  // --- VARIABLES DEL ACORDEÓN Y REPORTES ---
  menuAbierto: string = '';
  descuentoPrimeraCompra: number = 20;

  precioComboDestacado: number = 5000; 
  puntosEntrada: number = 500;
  puntosPochoclos: number = 150;
  puntosBebidas: number = 100;

  // --- VARIABLES DE BÚSQUEDA DE PELÍCULAS ---
  busqueda = '';
  peliculaEncontrada: any = null; 
  apiKey = 'fc9f4929df522ea4cc0981cc54a29b1e'; 

  // --- FUNCIONES DEL PANEL ADMIN GENERAL ---
  toggleAcordeon(menu: string) {
    if (this.menuAbierto === menu) {
      this.menuAbierto = ''; // Lo cierra si ya estaba abierto
    } else {
      this.menuAbierto = menu; // Abre el nuevo
    }
  }

  guardarDescuento() {
    alert(`¡Descuento actualizado al ${this.descuentoPrimeraCompra}%!`);
    // Lógica futura para guardar en Supabase
  }

  guardarPrecioCombo() {
    // Le enviamos el nuevo precio al servicio
    this.supabase.actualizarPrecioCombo(this.precioComboDestacado);
    
    alert(`¡Precio del combo destacado actualizado a $${this.precioComboDestacado}!`);
  }

  guardarPuntos(tipo: string, cantidad: number) {
    alert(`¡Puntos para ${tipo} actualizados a ${cantidad}!`);
  }

  descargarReporte(formato: string) {
    alert(`Simulando descarga de reporte en formato ${formato.toUpperCase()}...`);
    // Lógica futura de exportación
  }

  // --- FUNCIONES DE BÚSQUEDA Y GUARDADO DE PELÍCULAS ---
  buscarEnApiExterna() {
    const url = `https://api.themoviedb.org/3/search/movie?api_key=${this.apiKey}&query=${this.busqueda}&language=es-ES`;
    
    this.http.get<any>(url).subscribe((respuesta: any) => {
      if (respuesta.results && respuesta.results.length > 0) {
        this.peliculaEncontrada = respuesta.results[0];
        
        const detallesUrl = `https://api.themoviedb.org/3/movie/${this.peliculaEncontrada.id}?api_key=${this.apiKey}&language=es-ES`;
        
        this.http.get<any>(detallesUrl).subscribe((detalles: any) => {
          this.peliculaEncontrada.duracionReal = detalles.runtime;
        });
      } else {
        this.peliculaEncontrada = null;
        alert('No se encontraron películas con ese nombre.');
      }
    });
  }

  async guardarEnCineOcio() {
    if (!this.peliculaEncontrada) return;

    const tmdbGeneros: { [key: number]: string } = {
      28: "Acción", 12: "Aventura", 16: "Animación", 35: "Comedia",
      80: "Crimen", 99: "Documental", 18: "Drama", 10751: "Familia",
      14: "Fantasía", 36: "Historia", 27: "Terror", 10402: "Música",
      9648: "Misterio", 10749: "Romance", 878: "Ciencia Ficción",
      10770: "Película de TV", 53: "Suspense", 10752: "Bélica", 37: "Western"
    };

    const nuevaPelicula = {
      titulo: this.peliculaEncontrada.title,
      sinopsis: this.peliculaEncontrada.overview,
      imagen: `https://image.tmdb.org/t/p/w500${this.peliculaEncontrada.poster_path}`,
      banner: this.peliculaEncontrada.backdrop_path 
        ? `https://image.tmdb.org/t/p/w1280${this.peliculaEncontrada.backdrop_path}` 
        : `https://image.tmdb.org/t/p/w500${this.peliculaEncontrada.poster_path}`,
      duracion: this.peliculaEncontrada.duracionReal, 
      genero: this.peliculaEncontrada.genre_ids && this.peliculaEncontrada.genre_ids.length > 0
        ? this.peliculaEncontrada.genre_ids.map((id: number) => tmdbGeneros[id]).join(', ')
        : 'Sin especificar'
    };

    const exito = await this.supabase.insertarPelicula(nuevaPelicula);
    if (exito) {
      alert('¡Película agregada exitosamente a la cartelera de Cine Ocio!');
      this.peliculaEncontrada = null; 
      this.busqueda = '';
    }
  }
}