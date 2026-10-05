import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { SupabaseService } from '../../../services/supabase';
import { BotonVolverComponent } from '../boton-volver/boton-volver';
import { Router } from '@angular/router';

@Component({
  selector: 'app-pelicula-detalle',
  standalone: true,
  imports: [CommonModule, RouterModule, BotonVolverComponent],
  templateUrl: './pelicula-detalle.component.html',
  styleUrl: './pelicula-detalle.component.css'
})
export class PeliculaDetalleComponent implements OnInit {
  cdr = inject(ChangeDetectorRef);
  route = inject(ActivatedRoute);
  supabase = inject(SupabaseService);
  router = inject(Router);
  
  pelicula: any; 
  cargando = true; 
  mostrarComentarios = false;
  estrellas = [1, 2, 3, 4, 5];
  esPreventaVisual = false;
  fechaEstrenoVisual = '';

  idiomasDisponibles: string[] = [];
  formatosDisponibles: string[] = [];
  
  // AHORA GUARDAMOS OBJETOS, NO STRINGS
  horariosDisponibles: {hora: string, sala: string}[] = []; 
  
  idiomaSeleccionado: string = '';
  formatoSeleccionado: string = '';
  
  // AHORA GUARDAMOS EL OBJETO SELECCIONADO
  horarioSeleccionado: any = null; 

  diasDisponibles: { valor: Date, formatoTexto: string }[] = [];
  diaSeleccionado: Date | null = null;
  diaTextoSeleccionado: string = '';

  async ngOnInit() {
    const idParam = this.route.snapshot.paramMap.get('id');

    if (idParam) {
      const idNumerico = Number(idParam); 
      this.pelicula = await this.supabase.getPeliculaById(idNumerico as any);
      
      if (this.pelicula) {
        this.pelicula.calificacionPromedio = 4;
        this.pelicula.comentarios = [];

        const resenasDB = await this.supabase.getResenasPorPelicula(this.pelicula.titulo);
        
        if (resenasDB && resenasDB.length > 0) {
          const sumaTotal = resenasDB.reduce((acumulador: number, actual: any) => acumulador + actual.estrellas, 0);
          this.pelicula.calificacionPromedio = Math.round(sumaTotal / resenasDB.length);
          
          this.pelicula.comentarios = resenasDB.map((r: any) => ({
            id: r.id,
            usuario: r.usuario_nombre,
            texto: r.comentario
          }));
        } else {
          this.pelicula.calificacionPromedio = 0; 
          this.pelicula.comentarios = [];
        }

        // Vemos si es preventa
        if (this.pelicula.fecha_estreno) {
          const fechaEstreno = new Date(this.pelicula.fecha_estreno + 'T00:00:00');
          const hoy = new Date();
          hoy.setHours(0, 0, 0, 0);
          
          if (fechaEstreno > hoy) {
            this.esPreventaVisual = true;
            this.fechaEstrenoVisual = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'long' }).format(fechaEstreno);
          }
        }

        this.procesarFunciones();
      }
    }
    
    this.generarDiasSemanaCine(); 
    this.cargando = false; 
    this.cdr.detectChanges();
  }

  generarDiasSemanaCine() {
    let fechaInicio = new Date();
    fechaInicio.setHours(0, 0, 0, 0);

    if (this.pelicula && this.pelicula.fecha_estreno) {  
      const fechaEstreno = new Date(this.pelicula.fecha_estreno + 'T00:00:00');
      if (fechaEstreno > fechaInicio) {
        fechaInicio = fechaEstreno; 
      }
    }

    const formatter = new Intl.DateTimeFormat('es-AR', {
      timeZone: 'America/Argentina/Buenos_Aires',
      weekday: 'long', 
      day: 'numeric', 
      month: 'short'
    });

    let diaIterador = new Date(fechaInicio);
    let opciones = [];

    while (true) {
      opciones.push({
        valor: new Date(diaIterador),
        formatoTexto: formatter.format(diaIterador).toUpperCase()
      });

      if (diaIterador.getDay() === 3) {
        break; 
      }
      diaIterador.setDate(diaIterador.getDate() + 1);
    }

    this.diasDisponibles = opciones;
  }

  procesarFunciones() {
    if (this.pelicula && this.pelicula.funciones) {
      this.idiomasDisponibles = [...new Set<string>(this.pelicula.funciones.map((f: any) => f.idioma))];
    }
  }

  seleccionarIdioma(idioma: string) {
    this.idiomaSeleccionado = idioma;
    this.formatoSeleccionado = '';
    this.horarioSeleccionado = null; // LIMPIAMOS
    
    const funcionesFiltradas = this.pelicula.funciones.filter((f: any) => f.idioma === idioma);
    
    this.formatosDisponibles = [...new Set<string>(funcionesFiltradas.map((f: any) => f.formato))];
    this.horariosDisponibles = [];
  }

  seleccionarFormato(formato: string) {
    this.formatoSeleccionado = formato;
    this.horarioSeleccionado = null; // Limpiamos selección anterior

    const funcion = this.pelicula.funciones.find((f: any) => f.idioma === this.idiomaSeleccionado && f.formato === formato);
    
    if (funcion && funcion.horarios) {
      // 1. Convertimos los horarios al formato objeto
      let horariosValidos = funcion.horarios.map((h: any) => {
        if (typeof h === 'string') {
          return { hora: h, sala: 'Sala 1' };
        }
        return h;
      });

      // 2. FILTRO DE TIEMPO REAL: Si el día elegido es HOY, filtramos las horas que ya pasaron
      if (this.diaSeleccionado) {
        const ahora = new Date();
        const esHoy = this.diaSeleccionado.getDate() === ahora.getDate() &&
                      this.diaSeleccionado.getMonth() === ahora.getMonth() &&
                      this.diaSeleccionado.getFullYear() === ahora.getFullYear();

        if (esHoy) {
          const horaActual = ahora.getHours();
          const minutoActual = ahora.getMinutes();

          horariosValidos = horariosValidos.filter((h: any) => {
            const partes = h.hora.split(':');
            const horaFuncion = parseInt(partes[0], 10);
            const minutoFuncion = parseInt(partes[1], 10);

            // Solo conservamos la función si su hora es mayor a la actual, 
            // o si es la misma hora pero faltan minutos para que empiece.
            if (horaFuncion > horaActual) {
              return true;
            } else if (horaFuncion === horaActual && minutoFuncion > minutoActual) {
              return true;
            }
            return false; 
          });
        }
      }

      this.horariosDisponibles = horariosValidos;
    } else {
      this.horariosDisponibles = [];
    }
  }

  // Ahora recibimos un OBJETO
  seleccionarHorario(horarioObjeto: any) {
    this.horarioSeleccionado = horarioObjeto;
  }

  seleccionarDia(dia: Date, texto: string) {
    this.diaSeleccionado = dia;
    this.diaTextoSeleccionado = texto;
    this.idiomaSeleccionado = '';
    this.formatoSeleccionado = '';
    this.horarioSeleccionado = null; // LIMPIAMOS
  }

  continuarCompra() {
    if (this.diaTextoSeleccionado && this.idiomaSeleccionado && this.formatoSeleccionado && this.horarioSeleccionado) {
      this.supabase.carrito.update(estadoActual => ({
        ...estadoActual,
        pelicula: this.pelicula,
        dia: this.diaTextoSeleccionado,
        idioma: this.idiomaSeleccionado,
        formato: this.formatoSeleccionado,
        // DESARMAMOS EL OBJETO: Pasamos la hora y la sala al carrito
        horario: this.horarioSeleccionado.hora,
        sala: this.horarioSeleccionado.sala
      }));

      this.router.navigate(['/sala-cine']);
    }
  }
  
  toggleComentarios() {
    this.mostrarComentarios = !this.mostrarComentarios;
  }
}