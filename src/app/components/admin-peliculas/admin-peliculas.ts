import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SupabaseService } from '../../../services/supabase';
import { AlertaService } from '../../../services/alerta.service'; // <-- Importamos el servicio
import { BotonVolverComponent } from '../boton-volver/boton-volver';

@Component({
  selector: 'app-admin-peliculas',
  standalone: true,
  imports: [CommonModule, FormsModule, BotonVolverComponent],
  templateUrl: './admin-peliculas.html',
  styleUrl: './admin-peliculas.css'
})
export class AdminPeliculasComponent implements OnInit {
  supabase = inject(SupabaseService);
  alerta = inject(AlertaService); // <-- Inyectamos el servicio

  peliculasEnCartelera: any[] = [];
  peliculaAEditar: any = null;

  // Variables para la selección visual
  idiomaSeleccionado: string = 'Castellano';
  formatoSeleccionado: string = '2D';
  
  // Variables para armar la lista de horarios
  nuevoHorario: string = '';
  horarios: string[] = [];

  async ngOnInit() {
    this.peliculasEnCartelera = await this.supabase.getPeliculas();
  }

  agregarHorario() {
    if (this.nuevoHorario && !this.horarios.includes(this.nuevoHorario)) {
      this.horarios.push(this.nuevoHorario);
      this.horarios.sort(); // Ordena los horarios de menor a mayor automáticamente
      this.nuevoHorario = ''; // Limpia el input para cargar el siguiente
    }
  }

  eliminarHorario(horarioBorrar: string) {
    // Permite al admin hacer clic en un horario para borrarlo si se equivocó
    this.horarios = this.horarios.filter(h => h !== horarioBorrar);
  }

  async guardarCambios() {
    if (this.horarios.length === 0) {
      this.alerta.mostrar('Debes agregar al menos un horario para la función.', 'info');
      return;
    }
    
    // 1. Armamos el bloque de información
    const nuevaFuncion = {
      idioma: this.idiomaSeleccionado,
      formato: this.formatoSeleccionado,
      horarios: this.horarios
    };

    // 2. Traemos las funciones que ya tenga la película (o un arreglo vacío si es la primera)
    const funcionesActuales = this.peliculaAEditar.funciones || [];
    funcionesActuales.push(nuevaFuncion);

    // 3. Enviamos todo a Supabase
    try {
      await this.supabase.actualizarFunciones(this.peliculaAEditar.id, funcionesActuales);
      this.alerta.mostrar(`¡Funciones de ${this.peliculaAEditar.titulo} actualizadas con éxito!`, 'exito');
      this.horarios = []; // Limpiamos para seguir agregando
    } catch (error) {
      console.error('Error al guardar:', error);
      this.alerta.mostrar('Hubo un problema al guardar las funciones.', 'error');
    }
  }

  async eliminarPelicula() {
    if (!this.peliculaAEditar) return;
    
    // Doble confirmación usando nuestro modal con await
    const confirmacion = await this.alerta.confirmar(`¿Estás seguro de que querés borrar "${this.peliculaAEditar.titulo}" de la cartelera? Esta acción no se puede deshacer.`);
    
    if (confirmacion) {
      try {
        await this.supabase.eliminarPelicula(this.peliculaAEditar.id);
        this.alerta.mostrar('¡Película eliminada de la cartelera correctamente!', 'exito');
        
        // Recargamos la lista de películas para que desaparezca del <select>
        this.peliculasEnCartelera = await this.supabase.getPeliculas();
        
        // Limpiamos la pantalla
        this.peliculaAEditar = null;
        this.horarios = [];
      } catch (error) {
        console.error('Error al eliminar:', error);
        this.alerta.mostrar('Hubo un problema al intentar borrar la película.', 'error');
      }
    }
  }
}
