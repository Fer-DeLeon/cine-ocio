import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SupabaseService } from '../../../services/supabase'; // Ajustá tu ruta
import { BotonVolverComponent } from '../boton-volver/boton-volver';

@Component({
  selector: 'app-perfil',
  standalone: true,
  imports: [CommonModule, BotonVolverComponent],
  templateUrl: './perfil.component.html',
  styleUrl: './perfil.component.css'
})
export class PerfilComponent implements OnInit {
  supabase = inject(SupabaseService);

  // Variables requeridas por la consigna del TP
  puntosTotales: number = 0;
  creditoTotal: number = 0;
  fotoPerfilUrl: string = 'assets/default-avatar.png'; // Ideal para aplicar el Storage de la Clase 7[cite: 9]

  // Control del acordeón
  seccionAbierta: string = '';

  ngOnInit() {
    // Acá a futuro llamarás a Supabase para cargar los datos reales del usuario logueado
    this.cargarDatosUsuario();
  }

  cargarDatosUsuario() {
    // Simulamos la carga de datos por ahora
    this.puntosTotales = 1250;
    this.creditoTotal = 4500;
  }

  toggleSeccion(seccion: string) {
    if (this.seccionAbierta === seccion) {
      this.seccionAbierta = ''; // Cierra si ya estaba abierta
    } else {
      this.seccionAbierta = seccion; // Abre la nueva sección
    }
  }
}