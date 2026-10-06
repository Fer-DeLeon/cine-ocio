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
  horarios: any[] = []; // <-- AHORA GUARDA OBJETOS { hora, sala }

  async ngOnInit() {
    this.peliculasEnCartelera = await this.supabase.getPeliculas();
    this.cdr.detectChanges();
  }

// --- CEREBRO: ALGORITMO DE ASIGNACIÓN AUTOMÁTICA DE SALAS ---
  // Le agregamos el parámetro "formato" a la función
  encontrarSalaLibre(horaAperturaStr: string, duracionMinutos: number, formato: string): { sala: string | null, sugerencia: string } {
    const horaToMinutos = (hora: string) => {
      const [h, m] = hora.split(':').map(Number);
      return h * 60 + m;
    };

    const nuevoInicio = horaToMinutos(horaAperturaStr);
    const nuevoFin = nuevoInicio + duracionMinutos + 30; // 30 min de limpieza

    // 1. Creamos la agenda de las 10 salas
    const ocupacionesPorSala: { [sala: string]: {inicio: number, fin: number}[] } = {};
    for(let i = 1; i <= 10; i++) ocupacionesPorSala[`Sala ${i}`] = [];

    // 2. Revisamos TODA la base de datos para ver qué salas están ocupadas
    for (const peli of this.peliculasEnCartelera) {
      const duracionPeli = parseInt(peli.duracion) || 120; 
      
      if (peli.funciones) {
        for (const funcion of peli.funciones) {
          for (const horario of funcion.horarios) {
            const horaStr = typeof horario === 'string' ? horario : horario.hora;
            const salaStr = typeof horario === 'string' ? 'Sala 1' : horario.sala;
            
            if (ocupacionesPorSala[salaStr]) {
              const inicio = horaToMinutos(horaStr);
              // El final de la película ya contempla sus 30 min de limpieza
              const fin = inicio + duracionPeli + 30;
              ocupacionesPorSala[salaStr].push({inicio, fin});
            }
          }
        }
      }
    }

    for (const h of this.horarios) {
       const inicio = horaToMinutos(h.hora);
       const fin = inicio + duracionMinutos + 30;
       ocupacionesPorSala[h.sala].push({inicio, fin});
    }

    // --- LÓGICA DE HARDWARE POR FORMATO ---
    let salaInicio = 1;
    let salaFin = 8;

    if (formato === '2D') {
      salaInicio = 1;
      salaFin = 3;   // Salas 1, 2, 3
    } else if (formato === '3D') {
      salaInicio = 4;
      salaFin = 5;   // Salas 4, 5
    } else if (formato === '4D') {
      salaInicio = 6;
      salaFin = 7;   // Salas 6, 7
    } else if (formato === '5D') {
      salaInicio = 8;
      salaFin = 8;   // Sala 8
    }

    let sugerenciaMinutos = Infinity;

    // 3. Buscamos la primera sala libre
    for (let i = salaInicio; i <= salaFin; i++) {
      const sala = `Sala ${i}`;
      // Ordenamos las ocupaciones cronológicamente para encontrar huecos fácilmente
      const ocupaciones = ocupacionesPorSala[sala].sort((a, b) => a.inicio - b.inicio);
      
      let tieneChoque = false;
      for (const o of ocupaciones) {
        if (Math.max(nuevoInicio, o.inicio) < Math.min(nuevoFin, o.fin)) {
          tieneChoque = true;
          break; 
        }
      }

      if (!tieneChoque) {
        return { sala: sala, sugerencia: '' }; 
      }

      // SI HAY CHOQUE: Calculamos a qué hora exacta se libera esta sala
      let tiempoLibre = nuevoInicio;
      for (const o of ocupaciones) {
        if (o.fin <= tiempoLibre) continue; // Esta función ya pasó
        
        // Verificamos si hay un hueco lo suficientemente grande antes de la próxima función
        if (tiempoLibre + duracionMinutos + 30 <= o.inicio) {
          break; 
        }
        // Movemos el "tiempo libre" al final de la película actual (que ya incluye los 30 min extra)
        tiempoLibre = Math.max(tiempoLibre, o.fin);
      }

      // Guardamos la sala que se libere más temprano
      if (tiempoLibre < sugerenciaMinutos) {
        sugerenciaMinutos = tiempoLibre;
      }
    }

    // Convertimos los minutos calculados al formato texto HH:mm para el mensaje
    let sugerencia = '';
    if (sugerenciaMinutos !== Infinity) {
      const h = Math.floor(sugerenciaMinutos / 60) % 24; // %24 por si se pasa a la madrugada
      const m = sugerenciaMinutos % 60;
      sugerencia = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
    }

    return { sala: null, sugerencia: sugerencia };
  }
  // -------------------------------------------------------------

  agregarHorario() {
    if (!this.nuevoHorario) return;

    const yaExiste = this.horarios.find(h => h.hora === this.nuevoHorario);
    if (yaExiste) {
      this.alerta.mostrar('Este horario ya está agregado en la lista actual.', 'info');
      return;
    }

    const duracion = parseInt(this.peliculaAEditar.duracion) || 120;
    
    // Ahora guardamos el objeto completo que devuelve la función
    const resultado = this.encontrarSalaLibre(this.nuevoHorario, duracion, this.formatoSeleccionado);

    // Si sala es null, mostramos el error sumando la sugerencia calculada
    if (!resultado.sala) {
      this.alerta.mostrar(`No hay salas ${this.formatoSeleccionado} disponibles a las ${this.nuevoHorario}. Todas las salas estan ocupadas. Sala disponible a partir de las ${resultado.sugerencia} hs.`, 'error');
      return;
    }

    this.horarios.push({ hora: this.nuevoHorario, sala: resultado.sala });
    this.horarios.sort((a, b) => a.hora.localeCompare(b.hora));
    this.nuevoHorario = '';
  }

  eliminarHorario(horarioBorrar: any) {
    // Eliminamos filtrando por la hora
    this.horarios = this.horarios.filter(h => h.hora !== horarioBorrar.hora);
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
