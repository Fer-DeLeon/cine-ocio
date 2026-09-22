import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core'; 
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SupabaseService } from '../../../services/supabase'; 
import { MovieCardComponent } from '../movie-card/movie-card.component';

@Component({
  selector: 'app-cartelera',
  standalone: true,
  imports: [CommonModule, FormsModule, MovieCardComponent], 
  templateUrl: './cartelera.component.html',
  styleUrl: './cartelera.component.css'
})

export class CarteleraComponent implements OnInit {
  supabase = inject(SupabaseService);

  cdr = inject(ChangeDetectorRef);

  // Arreglo original con todas las películas y arreglo paralelo para mostrar los resultados
  peliculas: any[] = [];
  peliculasFiltradas: any[] = [];

  // Opciones del selector
  generos = ['Todos los géneros', 'Acción', 'Drama', 'Comedia', 'Terror', 'Ciencia Ficción', 'Animación'];
  
  // Variables enlazadas a la vista
  generoSeleccionado = 'Todos los géneros';
  textoBusqueda = '';

  async ngOnInit() {
    // Traemos TODAS las películas sin límite para la cartelera
    const data = await this.supabase.getPeliculas();
    if (data) {
      this.peliculas = data;
      this.peliculasFiltradas = data; // Inicialmente mostramos todas
      this.cdr.detectChanges();
    }
  }
 

  filtrarPeliculas() {
      this.peliculasFiltradas = this.peliculas.filter(pelicula => {
        // Agregamos un operador ternario para asegurarnos de que 'pelicula.titulo' no sea null o undefined
        const tituloSeguro = pelicula.titulo ? pelicula.titulo.toLowerCase() : '';
        const busquedaSegura = this.textoBusqueda ? this.textoBusqueda.toLowerCase() : '';
        
        const coincideTexto = tituloSeguro.includes(busquedaSegura);
        
        const coincideGenero = this.generoSeleccionado === 'Todos los géneros' || 
                              (pelicula.genero && pelicula.genero.includes(this.generoSeleccionado));

        return coincideTexto && coincideGenero;
      });
    }
}