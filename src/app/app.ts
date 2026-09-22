import { Component, OnInit, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet], // Asegurate de importar RouterOutlet
  templateUrl: './app.html', // Apunta a tu archivo existente
  styleUrl: './app.css'
})
export class App implements OnInit {
  http = inject(HttpClient);
  
  // Variables para la vista
  precioCombo = 5000; // Podés cambiar este valor o traerlo de Supabase luego
  estrenoProximo = {
    titulo: 'Cargando...',
    imagen: ''
  };

  // Reutilizamos tu apiKey
  apiKey = 'fc9f4929df522ea4cc0981cc54a29b1e';

  ngOnInit() {
    this.cargarProximoEstreno();
  }

  cargarProximoEstreno() {
    // Endpoint específico de TMDB para películas que están por salir
    const url = `https://api.themoviedb.org/3/movie/upcoming?api_key=${this.apiKey}&language=es-ES&page=1`;

    this.http.get<any>(url).subscribe((respuesta: any) => {
      if (respuesta.results && respuesta.results.length > 0) {
        // Tomamos la primera película de la lista de próximos estrenos
        const pelicula = respuesta.results[0];
        
        this.estrenoProximo = {
          titulo: pelicula.title,
          // Usamos el poster_path para armar la URL completa de la imagen
          imagen: `https://image.tmdb.org/t/p/w500${pelicula.poster_path}`
        };
      }
    });
  }
}