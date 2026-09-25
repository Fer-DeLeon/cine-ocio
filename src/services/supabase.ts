import { Injectable } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../environments/environment'; // Asegurate de que esta ruta sea la correcta

@Injectable({
  providedIn: 'root'
})
export class SupabaseService {
  private supabase: SupabaseClient;

  constructor() {
    // Inicializamos el cliente con las variables de ambiente
    this.supabase = createClient(environment.SUPABASE_URL, environment.SUPABASE_KEY);
  }

  // ==========================================
  // METODOS DE PELÍCULAS (Cartelera)
  // ==========================================

  async getPeliculas() {
    const { data, error } = await this.supabase
      .from('peliculas')
      .select('*');

    if (error) {
      console.error('Error obteniendo películas:', error);
      return [];
    }
    return data;
  }

  async insertarPelicula(pelicula: any) {
    const { data, error } = await this.supabase
      .from('peliculas')
      .insert([pelicula]);

    if (error) {
      console.error('Error al insertar película en Supabase:', error);
      return false;
    }
    return true;
  }

  async getPeliculaById(id: string) {
    const { data, error } = await this.supabase
      .from('peliculas')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      console.error('Error al obtener la película:', error);
      return null;
    }
    return data;
  }

  // ==========================================
  // METODOS DE USUARIOS Y AUTENTICACIÓN
  // ==========================================

  async iniciarSesion(email: string, password: string) {
    const { data, error } = await this.supabase.auth.signInWithPassword({
      email,
      password
    });
    
    if (error) throw error;
    return data;
  }

  async registrarUsuario(email: string, password: string, datosPersonales: any) {
    const { data: authData, error: authError } = await this.supabase.auth.signUp({
      email,
      password
    });

    if (authError) throw authError;

    if (authData.user) {
      const { error: dbError } = await this.supabase.from('Usuarios').insert([
        {
          id: authData.user.id,
          nombre: datosPersonales.nombre,
          apellido: datosPersonales.apellido,
          fecha_nacimiento: datosPersonales.fechaNacimiento,
          tipo_sangre: datosPersonales.tipoSangre,
          color_ojos: datosPersonales.colorOjos,
          dias_vacaciones: datosPersonales.diasVacaciones
        }
      ]);

      if (dbError) throw dbError;
    }
    
    return authData;
  }

  async cerrarSesion() {
    const { error } = await this.supabase.auth.signOut();
    if (error) throw error;
  }

  async obtenerSesion() {
    const { data, error } = await this.supabase.auth.getSession();
    if (error) throw error;
    return data.session;
  }

  onAuthChanges(callback: (event: string, session: any) => void) {
    this.supabase.auth.onAuthStateChange(callback);
  }

  // Trae los datos de la tabla Usuarios usando el ID de Auth
  async getPerfilUsuario(userId: string) {
    const { data, error } = await this.supabase
      .from('Usuarios')
      .select('nombre, apellido') // Traemos el nombre
      .eq('id', userId)
      .single();

    if (error) {
      console.error('Error obteniendo perfil:', error);
      return null;
    }
    return data;
  }
}

