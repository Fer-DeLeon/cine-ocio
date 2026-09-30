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

  // Variables para controlar la selección paso a paso
  idiomasDisponibles: string[] = [];
  formatosDisponibles: string[] = [];
  horariosDisponibles: string[] = [];

  idiomaSeleccionado: string = '';
  formatoSeleccionado: string = '';
  horarioSeleccionado: string = '';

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

        // NUEVO: Verificamos si es preventa para mostrar el cartel
        if (this.pelicula) {
        // --- LÓGICA DE RESEÑAS REALES ---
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
          // Si no hay reseñas: 0 ESTRELLAS y lista vacía
          this.pelicula.calificacionPromedio = 0; 
          this.pelicula.comentarios = [];
        }
        // --------------------------------

        // Verificamos si es preventa para mostrar el cartel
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

        this.procesarFunciones();
      }
    }
    
    // IMPORTANTE: generarDiasSemanaCine debe estar ACÁ, después de cargar la película
    this.generarDiasSemanaCine(); 
    
    this.cargando = false; 
    this.cdr.detectChanges();
  }

generarDiasSemanaCine() {
    let fechaInicio = new Date();
    fechaInicio.setHours(0, 0, 0, 0);

    // EL TRUCO MÁGICO: Si la película tiene fecha de estreno en el futuro, los días arrancan desde ahí
    if (this.pelicula && this.pelicula.fecha_estreno) {
      const fechaEstreno = new Date(this.pelicula.fecha_estreno + 'T00:00:00');
      if (fechaEstreno > fechaInicio) {
        fechaInicio = fechaEstreno; // Reemplazamos "hoy" por la fecha de estreno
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

    // Corta siempre el miércoles de esa semana (día 3)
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
      // Le agregamos <string> al Set para que TypeScript sepa el tipo exacto
      this.idiomasDisponibles = [...new Set<string>(this.pelicula.funciones.map((f: any) => f.idioma))];
    }
  }

  seleccionarIdioma(idioma: string) {
    this.idiomaSeleccionado = idioma;
    this.formatoSeleccionado = ''; // Reseteamos si cambia de idea
    this.horarioSeleccionado = '';
    
    // Filtramos los formatos disponibles solo para el idioma elegido
    const funcionesFiltradas = this.pelicula.funciones.filter((f: any) => f.idioma === idioma);
    
    // Aca también agregamos <string>
    this.formatosDisponibles = [...new Set<string>(funcionesFiltradas.map((f: any) => f.formato))];
    this.horariosDisponibles = [];
  }

  seleccionarFormato(formato: string) {
    this.formatoSeleccionado = formato;
    this.horarioSeleccionado = '';

    // Buscamos los horarios exactos para esa combinación de Idioma + Formato
    const funcion = this.pelicula.funciones.find((f: any) => f.idioma === this.idiomaSeleccionado && f.formato === formato);
    this.horariosDisponibles = funcion ? funcion.horarios : [];
  }

  seleccionarHorario(horario: string) {
    this.horarioSeleccionado = horario;
  }

  // MODIFICAMOS EL FLUJO DE SELECCIÓN
  seleccionarDia(dia: Date, texto: string) {
    this.diaSeleccionado = dia;
    this.diaTextoSeleccionado = texto;
    
    // Reseteamos las selecciones de abajo por si cambió de idea
    this.idiomaSeleccionado = '';
    this.formatoSeleccionado = '';
    this.horarioSeleccionado = '';
  }

  // ... (Tus funciones seleccionarIdioma, seleccionarFormato, seleccionarHorario quedan IGUALES)

  continuarCompra() {
    // Validamos que también haya elegido el día
    if (this.diaTextoSeleccionado && this.idiomaSeleccionado && this.formatoSeleccionado && this.horarioSeleccionado) {
      
      // Guardamos la decisión en la "caja fuerte"
      this.supabase.carrito.update(estadoActual => ({
        ...estadoActual,
        pelicula: this.pelicula,
        dia: this.diaTextoSeleccionado, // <-- GUARDAMOS EL DÍA
        idioma: this.idiomaSeleccionado,
        formato: this.formatoSeleccionado,
        horario: this.horarioSeleccionado
      }));

      this.router.navigate(['/sala-cine']); // Ya no hace falta mandar queryParams si usás el signal
    }
  }
  toggleComentarios() {
    this.mostrarComentarios = !this.mostrarComentarios;
  }
}