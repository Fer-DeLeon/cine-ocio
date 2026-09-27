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

  async ngOnInit() {
    const idParam = this.route.snapshot.paramMap.get('id');

    if (idParam) {
      const idNumerico = Number(idParam); 
      this.pelicula = await this.supabase.getPeliculaById(idNumerico as any);
      
      if (this.pelicula) {
        // INYECCIÓN TEMPORAL: Le agregamos los datos falsos a la película real
        this.pelicula.calificacionPromedio = 4;
        this.pelicula.comentarios = [
          { id: 1, usuario: 'JuanP', texto: '¡Excelente película! Los efectos son increíbles.' },
          { id: 2, usuario: 'MariaG', texto: 'Me gustó, pero el final es un poco lento.' }
        ];

        // Procesamos las funciones para llenar el primer paso (Lenguajes)
        this.procesarFunciones();
      }
    }
    
    this.cargando = false; 
    this.cdr.detectChanges();
  }

  toggleComentarios() {
    this.mostrarComentarios = !this.mostrarComentarios;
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

  continuarCompra() {
    if (this.idiomaSeleccionado && this.formatoSeleccionado && this.horarioSeleccionado) {
      console.log('Avanzando con:', this.idiomaSeleccionado, this.formatoSeleccionado, this.horarioSeleccionado);
      
      // NUEVO: Guardamos la decisión en la "caja fuerte" (el signal de Supabase)
      this.supabase.carrito.update(estadoActual => ({
        ...estadoActual,
        pelicula: this.pelicula, // Guardamos todo el objeto de la peli (título, imagen, etc)
        idioma: this.idiomaSeleccionado,
        formato: this.formatoSeleccionado,
        horario: this.horarioSeleccionado
      }));

      // Mantenemos tu navegación intacta para no romper la pantalla que sigue
      this.router.navigate(['/sala-cine'], {
        queryParams: {
          idioma: this.idiomaSeleccionado,
          formato: this.formatoSeleccionado,
          horario: this.horarioSeleccionado
        }
      });
    }
  }
}