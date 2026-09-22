import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
// 1. Corrección de ruta: Subimos 3 niveles (../../../) para salir de app/ y entrar al services/ de src/
import { SupabaseService } from '../../../services/supabase'; 

@Component({
  selector: 'app-admin-peliculas',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-peliculas.html',
  styleUrl: './admin-peliculas.css'
})
export class AdminPeliculasComponent {
  http = inject(HttpClient);
  supabase = inject(SupabaseService);

  busqueda = '';
  peliculaEncontrada: any = null; 
  
  apiKey = 'fc9f4929df522ea4cc0981cc54a29b1e'; 

  buscarEnApiExterna() {
    const url = `https://api.themoviedb.org/3/search/movie?api_key=${this.apiKey}&query=${this.busqueda}&language=es-ES`;
    
    // 2. Corrección de tipo: Le asignamos (respuesta: any) explícitamente al parámetro
    this.http.get<any>(url).subscribe((respuesta: any) => {
      if (respuesta.results && respuesta.results.length > 0) {
        // Guardamos el primer resultado básico
        this.peliculaEncontrada = respuesta.results[0];
        
        // Hacemos una segunda petición para traer los detalles extra (como la duración)
        const detallesUrl = `https://api.themoviedb.org/3/movie/${this.peliculaEncontrada.id}?api_key=${this.apiKey}&language=es-ES`;
        
        this.http.get<any>(detallesUrl).subscribe((detalles: any) => {
          // Le inyectamos la duración real a nuestro objeto encontrado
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
      28: "Acción",
      12: "Aventura",
      16: "Animación",
      35: "Comedia",
      80: "Crimen",
      99: "Documental",
      18: "Drama",
      10751: "Familia",
      14: "Fantasía",
      36: "Historia",
      27: "Terror",
      10402: "Música",
      9648: "Misterio",
      10749: "Romance",
      878: "Ciencia Ficción",
      10770: "Película de TV",
      53: "Suspense",
      10752: "Bélica",
      37: "Western"
    };

    const nuevaPelicula = {
      titulo: this.peliculaEncontrada.title,
      sinopsis: this.peliculaEncontrada.overview,
      imagen: `https://image.tmdb.org/t/p/w500${this.peliculaEncontrada.poster_path}`,
      banner: this.peliculaEncontrada.backdrop_path 
        ? `https://image.tmdb.org/t/p/w1280${this.peliculaEncontrada.backdrop_path}` 
        : `https://image.tmdb.org/t/p/w500${this.peliculaEncontrada.poster_path}`,
      duracion: this.peliculaEncontrada.duracionReal, // Podés dejarlo fijo por ahora, o buscarlo si haces otra petición a TMDB
      
      // Traducimos los números a palabras y los unimos con una coma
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
