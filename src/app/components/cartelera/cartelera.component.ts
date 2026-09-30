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

  // Arreglo original con todas las películas y arreglo paralelo para mostrar los resultados
  peliculas: any[] = [];
  peliculasFiltradas: any[] = [];
  peliculasPaginadas: any[] = [];
  paginaActual = 1;
  peliculasPorPagina = 8;
  totalPaginas = 1;

  // Opciones del selector
  generos = ['Todos los géneros', 'Acción', 'Aventura', 'Animación', 'Fantasía', 
    'Misterio', 'Drama', 'Comedia', 'Terror', 'Ciencia Ficción', 'Crimen', 
    'Documental'];
  
  // Variables enlazadas a la vista
  generoSeleccionado = 'Todos los géneros';
  textoBusqueda = '';

  async ngOnInit() {
    // Traemos TODAS las películas sin límite para la cartelera
    const data = await this.supabase.getPeliculas();
    console.log('Respuesta de Supabase:', data);
    if (data) {
      this.peliculas = data;
      this.peliculasFiltradas = data; // Inicialmente mostramos todas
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
    // Calculamos el total de páginas (ej: 9 películas / 8 = 1.12 -> sube a 2 páginas)
    this.totalPaginas = Math.ceil(this.peliculasFiltradas.length / this.peliculasPorPagina) || 1;
    
    const inicio = (this.paginaActual - 1) * this.peliculasPorPagina;
    const fin = inicio + this.peliculasPorPagina;
    
    // Extraemos solo las 8 películas correspondientes
    this.peliculasPaginadas = this.peliculasFiltradas.slice(inicio, fin);
  }

  // Método para los botones Anterior/Siguiente
  cambiarPagina(direccion: number) {
    const nuevaPagina = this.paginaActual + direccion;
    
    // Verificamos que no se pase de los límites
    if (nuevaPagina >= 1 && nuevaPagina <= this.totalPaginas) {
      this.paginaActual = nuevaPagina;
      this.calcularPaginacion(); // Volvemos a cortar el arreglo
    }
}
}