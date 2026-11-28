import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SupabaseService } from '../../../services/supabase';
import { AlertaService } from '../../../services/alerta.service';
import { BotonVolverComponent } from '../boton-volver/boton-volver';
import { ActivatedRoute } from '@angular/router';
import { SelectorDiaComponent } from '../selector-dia/selector-dia';

@Component({
  selector: 'app-admin-peliculas',
  standalone: true,
  imports: [CommonModule, FormsModule, BotonVolverComponent, SelectorDiaComponent],
  templateUrl: './admin-peliculas.html',
  styleUrl: './admin-peliculas.css'
})
export class AdminPeliculasComponent implements OnInit {
  supabase = inject(SupabaseService);
  route = inject(ActivatedRoute);
  alerta = inject(AlertaService);
  cdr = inject(ChangeDetectorRef); 

  peliculasEnCartelera: any[] = [];
  peliculaAEditar: any = null;

  idiomaSeleccionado: string = 'Castellano';
  formatoSeleccionado: string = '2D';
  
  nuevoHorario: string = '';
  horarios: any[] = []; 

  // Vigencia de las funciones que se están agregando (antes estaba en el panel del supervisor)
  fechaInicio: string | null = null;
  fechaFin: string | null = null;
  editandoFecha: 'inicio' | 'fin' | null = null;

  async ngOnInit() {
    this.peliculasEnCartelera = await this.supabase.getPeliculas();

    // Si venimos de "Crear película" (?id=...), dejamos esa película elegida para cargarle los horarios
    const id = this.route.snapshot.queryParamMap.get('id');
    if (id) {
      this.peliculaAEditar = this.peliculasEnCartelera.find((p: any) => String(p.id) === id) || null;
      this.alCambiarPelicula();
    }
    this.cdr.detectChanges();
  }

  // ===== Película elegida =====

  /** Al elegir otra película se limpia lo que se estaba cargando y la vigencia arranca en su primer día válido. */
  alCambiarPelicula() {
    this.horarios = [];
    this.nuevoHorario = '';
    this.fechaInicio = this.inicioPorDefecto();
    this.fechaFin = null;
    this.editandoFecha = null;
  }

  /** Funciones que la película ya tiene guardadas (para mostrarlas abajo). */
  get funcionesCargadas(): any[] {
    const lista: any[] = [];
    for (const funcion of this.peliculaAEditar?.funciones || []) {
      for (const horario of funcion.horarios || []) {
        const h = typeof horario === 'string' ? { hora: horario, sala: 'Sala 1' } : horario;
        lista.push({ formato: funcion.formato, idioma: funcion.idioma, ...h });
      }
    }
    return lista.sort((a, b) => a.hora.localeCompare(b.hora));
  }

  // ===== Vigencia (día de comienzo y día final) =====

  /** Por defecto: hoy, o el día del estreno si todavía no se estrenó. */
  private inicioPorDefecto(): string {
    const hoy = this.hoyIso();
    const estreno = this.peliculaAEditar?.fecha_estreno;
    return estreno && estreno > hoy ? estreno : hoy;
  }

  hoyIso(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  formatearFecha(iso: string | null | undefined, textoVacio = 'Sin fecha'): string {
    return SelectorDiaComponent.formatear(iso, textoVacio);
  }

  toggleEditorFecha(campo: 'inicio' | 'fin') {
    this.editandoFecha = this.editandoFecha === campo ? null : campo;
  }

  elegirFechaInicio(iso: string | null) {
    this.fechaInicio = iso;
    // Si el fin quedaba antes del nuevo comienzo, se borra para no dejar un rango inválido
    if (iso && this.fechaFin && this.fechaFin < iso) {
      this.fechaFin = null;
      this.alerta.mostrar('El día final quedaba antes del nuevo comienzo, así que se borró. Elegilo de nuevo.', 'info');
    }
    this.editandoFecha = null;
    this.reasignarSalas();
  }

  elegirFechaFin(iso: string | null) {
    this.fechaFin = iso;
    this.editandoFecha = null;
    this.reasignarSalas();
  }

 
  /**
   * ¿Se cruzan dos rangos de fechas 'YYYY-MM-DD'? null = sin límite de ese lado
   * (sin inicio = desde siempre, sin fin = para siempre).
   */
  private rangosSeCruzan(inicioA: string | null, finA: string | null, inicioB: string | null, finB: string | null): boolean {
    const aEmpiezaAntesDeQueTermineB = !inicioA || !finB || inicioA <= finB;
    const bEmpiezaAntesDeQueTermineA = !inicioB || !finA || inicioB <= finA;
    return aEmpiezaAntesDeQueTermineB && bEmpiezaAntesDeQueTermineA;
  }

  /**
   * Si cambian las fechas con horarios ya cargados, las salas se vuelven a calcular
   * con la nueva vigencia. Los que ya no tienen sala libre se quitan (y se avisa).
   */
  private reasignarSalas() {
    if (this.horarios.length === 0) return;

    const duracion = parseInt(this.peliculaAEditar?.duracion) || 120;
    const anteriores = [...this.horarios];
    const sinLugar: string[] = [];
    this.horarios = [];

    for (const h of anteriores) {
      const resultado = this.encontrarSalaLibre(h.hora, duracion, this.formatoSeleccionado);
      if (resultado.sala) {
        this.horarios.push({ hora: h.hora, sala: resultado.sala });
      } else {
        sinLugar.push(h.hora);
      }
    }
    this.horarios.sort((a, b) => a.hora.localeCompare(b.hora));

    if (sinLugar.length > 0) {
      this.alerta.mostrar(`Con las nuevas fechas no hay sala libre para: ${sinLugar.join(', ')} hs. Se quitaron de la lista.`, 'info');
    }
  }

  /** ¿La función ya terminó? (su día final es anterior a hoy) */
  estaFinalizada(funcion: any): boolean {
    return !!funcion.fecha_fin && funcion.fecha_fin < this.hoyIso();
  }

  encontrarSalaLibre(horaAperturaStr: string, duracionMinutos: number, formato: string): { sala: string | null, sugerencia: string } {
    const horaToMinutos = (hora: string) => {
      const [h, m] = hora.split(':').map(Number);
      return h * 60 + m;
    };

    const nuevoInicio = horaToMinutos(horaAperturaStr);
    const nuevoFin = nuevoInicio + duracionMinutos + 30;  //30 minutos de espera

    // 1. Creamos la agenda de las 8 salas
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

            // Solo ocupa la sala si sus fechas se cruzan con las de las funciones que estamos cargando
            // (ej: una función que terminó el 22/10 no bloquea una que empieza el 28/11)
            const inicioExistente = typeof horario === 'string' ? null : horario.fecha_inicio;
            const finExistente = typeof horario === 'string' ? null : horario.fecha_fin;
            if (!this.rangosSeCruzan(this.fechaInicio, this.fechaFin, inicioExistente, finExistente)) continue;
            
            if (ocupacionesPorSala[salaStr]) {
              const inicio = horaToMinutos(horaStr);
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

    let salaInicio = 1;
    let salaFin = 8;

    if (formato === '2D') {
      salaInicio = 1;
      salaFin = 3;   
    } else if (formato === '3D') {
      salaInicio = 4;
      salaFin = 5; 
    } else if (formato === '4D') {
      salaInicio = 6;
      salaFin = 7;  
    } else if (formato === '5D') {
      salaInicio = 8;
      salaFin = 8; 
    }

    let sugerenciaMinutos = Infinity;

    // 3. Buscamos la primera sala libre
    for (let i = salaInicio; i <= salaFin; i++) {
      const sala = `Sala ${i}`;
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
        if (o.fin <= tiempoLibre) continue;
        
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
      const h = Math.floor(sugerenciaMinutos / 60) % 24;
      const m = sugerenciaMinutos % 60;
      sugerencia = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
    }

    return { sala: null, sugerencia: sugerencia };
  }

  agregarHorario() {
    if (!this.nuevoHorario) return;

    const yaExiste = this.horarios.find(h => h.hora === this.nuevoHorario);
    if (yaExiste) {
      this.alerta.mostrar('Este horario ya está agregado en la lista actual.', 'info');
      return;
    }

    const duracion = parseInt(this.peliculaAEditar.duracion) || 120;
    const resultado = this.encontrarSalaLibre(this.nuevoHorario, duracion, this.formatoSeleccionado);

    if (!resultado.sala) {
      this.alerta.mostrar(`No hay salas ${this.formatoSeleccionado} disponibles a las ${this.nuevoHorario}. Todas las salas estan ocupadas. Sala disponible a partir de las ${resultado.sugerencia} hs.`, 'error');
      return;
    }

    this.horarios.push({ hora: this.nuevoHorario, sala: resultado.sala });
    this.horarios.sort((a, b) => a.hora.localeCompare(b.hora));
    this.nuevoHorario = '';
  }

  eliminarHorario(horarioBorrar: any) {
    this.horarios = this.horarios.filter(h => h.hora !== horarioBorrar.hora);
  }

  async guardarCambios() {
    if (this.horarios.length === 0) {
      this.alerta.mostrar('Debes agregar al menos un horario para generar la función.', 'info');
      return;
    }

    if (!this.fechaInicio) {
      this.alerta.mostrar('Elegí el día de comienzo de las funciones.', 'info');
      return;
    }

    // Cada horario guarda su vigencia: desde fechaInicio hasta fechaFin (null = sin fecha de fin)
    const horariosClonados = this.horarios.map(h => ({
      ...h,
      fecha_inicio: this.fechaInicio,
      fecha_fin: this.fechaFin
    }));

    const nuevaFuncion = {
      idioma: this.idiomaSeleccionado,
      formato: this.formatoSeleccionado,
      horarios: horariosClonados
    };

    const funcionesActuales = Array.isArray(this.peliculaAEditar.funciones) 
        ? [...this.peliculaAEditar.funciones] 
        : [];
    
    // Le agregamos la nueva
    funcionesActuales.push(nuevaFuncion);

    try {
      // Mandamos la lista COMPLETA (viejas + nuevas) a la base de datos
      await this.supabase.actualizarFunciones(this.peliculaAEditar.id, funcionesActuales);
      
      // Actualizamos el objeto local en pantalla para que también lo recuerde
      this.peliculaAEditar.funciones = funcionesActuales;

      this.alerta.mostrar(`¡Funciones de ${this.peliculaAEditar.titulo} actualizadas con éxito!`, 'exito');
      
      // Limpiamos los campos para poder agregar otra sin que se pisen
      this.horarios = [];
      this.editandoFecha = null;
      this.cdr.detectChanges(); 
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
