import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { SupabaseService } from '../../../services/supabase'; // Ajustá la ruta

@Component({
  selector: 'app-pelicula-detalle',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './pelicula-detalle.component.html',
  styleUrl: './pelicula-detalle.component.css'
})
export class PeliculaDetalleComponent implements OnInit {
  cdr = inject(ChangeDetectorRef);
  route = inject(ActivatedRoute);
  supabase = inject(SupabaseService);
  
  pelicula: any; // Ahora arranca vacío
  idiomaSeleccionado: string | null = null;
  funcionSeleccionada: any | null = null;
  cargando = true; // Para mostrar un spinner si tarda
  mostrarComentarios = false;
  estrellas = [1, 2, 3, 4, 5];

async ngOnInit() {
    const idParam = this.route.snapshot.paramMap.get('id');

    if (idParam) {
      // Convertimos el string de la URL a número
      const idNumerico = Number(idParam); 
      this.pelicula = await this.supabase.getPeliculaById(idNumerico as any);
      
      // INYECCIÓN TEMPORAL: Le agregamos los datos falsos a la película real
      if (this.pelicula) {
        this.pelicula.calificacionPromedio = 4;
        this.pelicula.comentarios = [
          { id: 1, usuario: 'JuanP', texto: '¡Excelente película! Los efectos son increíbles.' },
          { id: 2, usuario: 'MariaG', texto: 'Me gustó, pero el final es un poco lento.' }
        ];
      }
    }
    
    // Lo sacamos del if para que SIEMPRE apague el cargando, pase lo que pase
    this.cargando = false; 
    this.cdr.detectChanges();
  }

  // Agregá este método al final de tu componente para que el HTML pueda hacer click en la "v"
  toggleComentarios() {
    this.mostrarComentarios = !this.mostrarComentarios;
  }

  seleccionarIdioma(idioma: string) {
    this.idiomaSeleccionado = idioma;
  }

  seleccionarFuncion(tipo: string, horario: string) {
    this.funcionSeleccionada = { tipo, horario };
  }

  // Verifica si un horario específico es el que está seleccionado actualmente
  esFuncionSeleccionada(tipo: string, horario: string): boolean {
    return this.funcionSeleccionada?.tipo === tipo && 
           this.funcionSeleccionada?.horario === horario;
  }

  continuarCompra() {
    if (this.idiomaSeleccionado && this.funcionSeleccionada) {
      console.log('Avanzando con:', this.idiomaSeleccionado, this.funcionSeleccionada);
      // Acá agregaremos la navegación hacia la pantalla del mapa de butacas
    }
  }

}