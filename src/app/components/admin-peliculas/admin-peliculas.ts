import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SupabaseService } from '../../../services/supabase';
import { AlertaService } from '../../../services/alerta.service';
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
  alerta = inject(AlertaService);
  cdr = inject(ChangeDetectorRef); 

  peliculasEnCartelera: any[] = [];
  peliculaAEditar: any = null;

  idiomaSeleccionado: string = 'Castellano';
  formatoSeleccionado: string = '2D';
  
  nuevoHorario: string = '';
  horarios: string[] = [];

  async ngOnInit() {
    this.peliculasEnCartelera = await this.supabase.getPeliculas();
    this.cdr.detectChanges();
  }

  agregarHorario() {
    if (this.nuevoHorario && !this.horarios.includes(this.nuevoHorario)) {
      this.horarios.push(this.nuevoHorario);
      this.horarios.sort();
      this.nuevoHorario = '';
    }
  }

  eliminarHorario(horarioBorrar: string) {
    this.horarios = this.horarios.filter(h => h !== horarioBorrar);//al hacer el click lo borra
  }

  async guardarCambios() {
    if (this.horarios.length === 0) {
      this.alerta.mostrar('Debes agregar al menos un horario para generar la función.', 'info');
      return;
    }

    const nuevaFuncion = {
      idioma: this.idiomaSeleccionado,
      formato: this.formatoSeleccionado,
      horarios: this.horarios
    };

    const funcionesActuales = this.peliculaAEditar.funciones || [];
    funcionesActuales.push(nuevaFuncion);

    try {
      await this.supabase.actualizarFunciones(this.peliculaAEditar.id, funcionesActuales);
      this.alerta.mostrar(`¡Funciones de ${this.peliculaAEditar.titulo} actualizadas con éxito!`, 'exito');
      this.horarios = [];
    } catch (error) {
      console.error('Error al guardar:', error);
      this.alerta.mostrar('Hubo un problema al guardar las funciones.', 'error');
    }
  }

  async eliminarPelicula() {
    if (!this.peliculaAEditar) return;
    
    const confirmacion = await this.alerta.confirmar(`¿Estás seguro de que querés borrar "${this.peliculaAEditar.titulo}" de la cartelera?`);
    
    if (confirmacion) {
      try {
        await this.supabase.eliminarPelicula(this.peliculaAEditar.id);
        this.alerta.mostrar('¡Película eliminada de la cartelera!', 'exito');
        
        this.peliculasEnCartelera = await this.supabase.getPeliculas();
        
        this.peliculaAEditar = null;
        this.horarios = [];
      } catch (error) {
        this.alerta.mostrar('Hubo un problema al intentar borrar la película.', 'error');
      }
    }
  }
}
