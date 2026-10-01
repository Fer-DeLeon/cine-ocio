import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core'; 
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SupabaseService } from '../../../services/supabase'; 
import { MovieCardComponent } from '../movie-card/movie-card.component';
import { BotonVolverComponent } from '../boton-volver/boton-volver';

@Component({
  selector: 'app-cartelera',
  standalone: true,
  imports: [CommonModule, FormsModule, MovieCardComponent, BotonVolverComponent], 
  templateUrl: './cartelera.component.html',
  styleUrl: './cartelera.component.css'
})

export class CarteleraComponent implements OnInit {
  supabase = inject(SupabaseService);

  cdr = inject(ChangeDetectorRef);

  peliculas: any[] = [];
  peliculasFiltradas: any[] = [];
  peliculasPaginadas: any[] = [];
  paginaActual = 1;
  peliculasPorPagina = 8;
  totalPaginas = 1;
  generoSeleccionado = 'Todos los géneros';
  textoBusqueda = '';

  generos = ['Todos los géneros', 'Acción', 'Aventura', 'Animación', 'Fantasía', 
    'Misterio', 'Drama', 'Comedia', 'Terror', 'Ciencia Ficción', 'Crimen', 
    'Documental'];

// Traemos TODAS las películas
  async ngOnInit() {
    const data = await this.supabase.getPeliculas();
    console.log('Respuesta de Supabase:', data);
    if (data) {
      this.peliculas = data;
      this.peliculasFiltradas = data;
      this.calcularPaginacion();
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

      this.paginaActual = 1; 
      this.calcularPaginacion();
    }

    calcularPaginacion() {
    this.totalPaginas = Math.ceil(this.peliculasFiltradas.length / this.peliculasPorPagina) || 1; // Calculamos el total de páginas 
    
    const inicio = (this.paginaActual - 1) * this.peliculasPorPagina;
    const fin = inicio + this.peliculasPorPagina;
    
    this.peliculasPaginadas = this.peliculasFiltradas.slice(inicio, fin); // Extraemos solo las 8 películas correspondientes
  }

  // Método para los botones Anterior/Siguiente
  cambiarPagina(direccion: number) {
    const nuevaPagina = this.paginaActual + direccion;
    
    if (nuevaPagina >= 1 && nuevaPagina <= this.totalPaginas) {
      this.paginaActual = nuevaPagina;
      this.calcularPaginacion(); 
    }
}
}