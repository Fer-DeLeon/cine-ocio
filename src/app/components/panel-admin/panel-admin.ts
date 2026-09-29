import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms'; // <-- Ya no hace falta ReactiveFormsModule acá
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
  // (Quitamos el FormBuilder porque los formularios reactivos ahora viven en modificar-candy)

  // --- VARIABLES DEL ACORDEÓN Y REPORTES ---
  menuAbierto: string = '';
  descuentoPrimeraCompra: number = 20;

  nuevoDescuentoEdad: number = 0;
  nuevaEdadMinima: number = 50;

  precioComboDestacado: number = 5000; 
  puntosEntrada: number = 500;
  puntosPochoclos: number = 150;
  puntosBebidas: number = 100;

  // --- VARIABLES DE BÚSQUEDA DE PELÍCULAS ---
  busqueda = '';
  peliculaEncontrada: any = null; 
  apiKey = 'fc9f4929df522ea4cc0981cc54a29b1e'; 

  // --- VARIABLES PARA CANJE DE PUNTOS ---
  pestanaPuntos: 'entradas' | 'candy' = 'entradas';
  listaProductosCandyPuntos: any[] = [];
  itemPuntosSeleccionado: any = null;
  nuevoValorPuntos: number = 0;

  // Las entradas las manejamos de forma local (o podés traerlas de la BD a futuro)
  listaEntradasPuntos = [
    { id: 'comun', nombre: 'Entrada Común', puntos: 500 },
    { id: 'vip', nombre: 'Entrada VIP', puntos: 700 }
  ];

  // --- FUNCIONES DEL PANEL ADMIN GENERAL ---
  async toggleAcordeon(menu: string) {
    if (this.menuAbierto === menu) {
      this.menuAbierto = '';
    } else {
      this.menuAbierto = menu;
      // Si abre la sección de puntos, traemos el candy actualizado de Supabase
      if (menu === 'puntos') {
        this.listaProductosCandyPuntos = await this.supabase.getProductosCandy();
      }
    }
  }

  async ngOnInit() {
    await this.supabase.cargarConfiguraciones();
    this.descuentoPrimeraCompra = this.supabase.descuentoGlobal(); 
    
    // CARGAMOS LA CONFIGURACIÓN DE EDAD AL ABRIR EL PANEL
    this.nuevoDescuentoEdad = this.supabase.descuentoEdad();
    this.nuevaEdadMinima = this.supabase.edadMinima();
    
    this.cargarListaCandy();
  }

  async cargarListaCandy() {
    this.listaProductosCandyPuntos = await this.supabase.getProductosCandy();
  }
  
  async guardarDescuento() {
    try {
      await this.supabase.actualizarDescuentoGlobal(this.descuentoPrimeraCompra);
      alert(`¡Descuento actualizado exitosamente al ${this.descuentoPrimeraCompra}% en la base de datos!`);
    } catch (error) {
      alert('Hubo un error al actualizar el descuento.');
    }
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
        : 'Sin especificar',
      // NUEVO: Guardamos la fecha de estreno desde TMDB
      fecha_estreno: this.peliculaEncontrada.release_date
    };

    const exito = await this.supabase.insertarPelicula(nuevaPelicula);
    if (exito) {
      alert('¡Película agregada exitosamente a la cartelera de Cine Ocio!');
      this.peliculaEncontrada = null; 
      this.busqueda = '';
    }
  }

cambiarPestanaPuntos(pestana: 'entradas' | 'candy') {
    this.pestanaPuntos = pestana;
    this.itemPuntosSeleccionado = null; // Reseteamos la selección al cambiar de pestaña
    this.nuevoValorPuntos = 0;
  }

  seleccionarItemPuntos(event: any) {
    const id = event.target.value;
    if (!id) {
      this.itemPuntosSeleccionado = null;
      return;
    }

    // Buscamos el ítem según la pestaña en la que estemos
    if (this.pestanaPuntos === 'entradas') {
      this.itemPuntosSeleccionado = this.listaEntradasPuntos.find(e => e.id === id);
    } else {
      this.itemPuntosSeleccionado = this.listaProductosCandyPuntos.find(p => p.id == id);
    }

    // Cargamos su valor actual en el input
    this.nuevoValorPuntos = this.itemPuntosSeleccionado.puntos || 0;
  }

  async guardarNuevosPuntos() {
    if (!this.itemPuntosSeleccionado) return;

    if (this.pestanaPuntos === 'entradas') {
      // Si es entrada, actualizamos el arreglo local
      this.itemPuntosSeleccionado.puntos = this.nuevoValorPuntos;
      alert(`¡Puntos de ${this.itemPuntosSeleccionado.nombre} actualizados a ${this.nuevoValorPuntos}!`);
    } else {
      // Si es candy, hacemos el UPDATE en Supabase usando la función que ya tenías
      try {
        await this.supabase.actualizarProductoCandy(this.itemPuntosSeleccionado.id, { puntos: this.nuevoValorPuntos });
        this.itemPuntosSeleccionado.puntos = this.nuevoValorPuntos; // Reflejamos el cambio localmente
        alert(`¡Puntos de ${this.itemPuntosSeleccionado.nombre} actualizados a ${this.nuevoValorPuntos}!`);
      } catch (error) {
        alert('Error al actualizar los puntos en la base de datos.');
      }
    }
  }

  async guardarConfiguracionEdad() {
    try {
      // 1. Forzamos la conversión a números reales
      const descuento = Number(this.nuevoDescuentoEdad);
      const edad = Number(this.nuevaEdadMinima);

      // 2. Los enviamos al servicio
      await this.supabase.actualizarDescuentoEdad(descuento, edad);
      alert('¡Descuento automático por edad actualizado correctamente en la base de datos!');
    } catch (error) {
      alert('Hubo un error al actualizar. Mirá la consola para más detalles.');
    }
  }

}