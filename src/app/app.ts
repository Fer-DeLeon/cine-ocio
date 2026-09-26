import { Component, OnInit, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterOutlet, RouterModule } from '@angular/router';
import { SupabaseService } from '../services/supabase'; 
import { CommonModule, Location } from '@angular/common';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterModule, CommonModule],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App implements OnInit {
  http = inject(HttpClient);
  supabase = inject(SupabaseService); // Inyectamos Supabase
  location = inject(Location);

  // Variables para la vista
  precioCombo = this.supabase.precioComboDestacado; 
  estrenoProximo = { titulo: 'Cargando...', imagen: '' };
  apiKey = 'fc9f4929df522ea4cc0981cc54a29b1e';

  // Variables para el control de sesión
  sesionActiva = false;
  nombreUsuario = '';
  menuAbierto = false; // Controla si se despliega el menú

  volverAtras() {
    this.location.back();
  }

  ngOnInit() {
    this.cargarProximoEstreno();
    this.verificarEstadoSesion();

    // Escuchamos en tiempo real si el usuario se loguea desde el login.ts
    this.supabase.onAuthChanges((event, session) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') {
        this.verificarEstadoSesion();
      }
    });
  }

  async verificarEstadoSesion() {
    try {
      const session = await this.supabase.obtenerSesion();
      if (session) {
        this.sesionActiva = true;
        // Buscamos el nombre en la base de datos
        const perfil = await this.supabase.getPerfilUsuario(session.user.id);
        this.nombreUsuario = perfil ? perfil.nombre : 'USUARIO';
      } else {
        // Si no hay sesión, reiniciamos las variables
        this.sesionActiva = false;
        this.nombreUsuario = '';
        this.menuAbierto = false;
      }
    } catch (error) {
      console.error('Error al verificar sesión', error);
    }
  }

  // Abre y cierra el menú desplegable
  toggleMenu() {
    this.menuAbierto = !this.menuAbierto;
  }

  async cerrarSesion() {
    await this.supabase.cerrarSesion();
    this.menuAbierto = false;
    // Al hacer cerrarSesion, se dispara 'SIGNED_OUT' y verificarEstadoSesion oculta el botón solo
  }

  cargarProximoEstreno() {
    const url = `https://api.themoviedb.org/3/movie/upcoming?api_key=${this.apiKey}&language=es-ES&page=1`;
    this.http.get<any>(url).subscribe((respuesta: any) => {
      if (respuesta.results && respuesta.results.length > 0) {
        const pelicula = respuesta.results[0];
        this.estrenoProximo = {
          titulo: pelicula.title,
          imagen: `https://image.tmdb.org/t/p/w500${pelicula.poster_path}`
        };
      }
    });
  }
  get miRol() {
    return this.supabase.rolDelUsuario;
  }
}