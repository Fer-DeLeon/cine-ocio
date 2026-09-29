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
        this.pelicula.comentarios = [
          { id: 1, usuario: 'JuanP', texto: '¡Excelente película! Los efectos son increíbles.' },
          { id: 2, usuario: 'MariaG', texto: 'Me gustó, pero el final es un poco lento.' }
        ];

        this.procesarFunciones();
      }
    }
    
    // IMPORTANTE: Movemos esta función acá abajo para que se ejecute DESPUÉS de cargar la peli
    this.generarDiasSemanaCine(); 
    
    this.cargando = false; 
    this.cdr.detectChanges();
  }

  // ... (procesarFunciones, seleccionarIdioma, etc. quedan iguales) ...

  generarDiasSemanaCine() {
    let fechaInicio = new Date();
    fechaInicio.setHours(0, 0, 0, 0);

    // LÓGICA DE PREVENTA: Si la película tiene fecha de estreno en el futuro, arrancamos desde ahí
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

    // Buscamos hasta encontrar el próximo miércoles (fin de la semana de cine)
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
}