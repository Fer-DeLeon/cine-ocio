import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core'; 
import { CommonModule } from '@angular/common';
import { SupabaseService } from '../../../services/supabase'; 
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
  cdr = inject(ChangeDetectorRef); 

  puntosTotales: number = 0;
  creditoTotal: number = 0;
  fotoPerfilUrl: string = 'assets/default-avatar.png'; 
  seccionAbierta: string = '';

  // Variables para el historial y paginación
  historialCompleto: any[] = [];
  peliculasPaginadas: any[] = [];
  paginaActual = 1;
  itemsPorPagina = 2; // Mostramos 2 por página como en tu boceto
  totalPaginas = 1;

  ngOnInit() {
    this.cargarDatosUsuario();
  }

  async cargarDatosUsuario() {
    const sesion = await this.supabase.obtenerSesion();
    
    if (sesion?.user?.id) {
      const perfil = await this.supabase.getPerfilUsuario(sesion.user.id);
      
      if (perfil) {
        this.puntosTotales = perfil.puntos || 0;
        this.creditoTotal = 4500; 
        
        // Cargamos el historial de películas
        await this.cargarHistorialPeliculas(sesion.user.id);
        
        this.cdr.detectChanges(); 
      }
    }
  }

  async cargarHistorialPeliculas(userId: string) {
    // Traemos los tickets del usuario y todas las películas de la cartelera
    const tickets = await this.supabase.getHistorialTickets(userId);
    const cartelera = await this.supabase.getPeliculas();

    // Armamos un nuevo arreglo cruzando los datos para tener el póster
    this.historialCompleto = tickets.map(ticket => {
      const peliEncontrada = cartelera.find((p: any) => p.titulo === ticket.pelicula);
      return {
        ...ticket,
        poster: peliEncontrada ? peliEncontrada.imagen : 'assets/no-poster.png', // Imagen por defecto si no la encuentra
        calificacionEstrellas: '★★★★☆' // Calificación hardcodeada como pediste
      };
    });

    this.calcularPaginacion();
  }

  calcularPaginacion() {
    this.totalPaginas = Math.ceil(this.historialCompleto.length / this.itemsPorPagina) || 1;
    const inicio = (this.paginaActual - 1) * this.itemsPorPagina;
    const fin = inicio + this.itemsPorPagina;
    
    this.peliculasPaginadas = this.historialCompleto.slice(inicio, fin);
  }

  cambiarPagina(direccion: number) {
    const nuevaPagina = this.paginaActual + direccion;
    if (nuevaPagina >= 1 && nuevaPagina <= this.totalPaginas) {
      this.paginaActual = nuevaPagina;
      this.calcularPaginacion();
    }
  }

  toggleSeccion(seccion: string) {
    if (this.seccionAbierta === seccion) {
      this.seccionAbierta = ''; 
    } else {
      this.seccionAbierta = seccion; 
    }
  }
}