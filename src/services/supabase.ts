import { Injectable } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class SupabaseService {
  private supabase: SupabaseClient;

  constructor() {
    // Inicializamos el cliente con las credenciales de tu proyecto
    this.supabase = createClient(environment.SUPABASE_URL, environment.SUPABASE_KEY);
  }

  // Método para obtener todas las películas (lo usaremos en Cartelera y Home)
  async getPeliculas() {
    // Hacemos una consulta a la tabla 'peliculas' (que crearemos luego en Supabase)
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
      console.error('Error al insertar en Supabase:', error);
      return false;
    }
    return true;
  }

  async getPeliculaById(id: string) {
    const { data, error } = await this.supabase
      .from('peliculas')
      .select('*')
      .eq('id', id)
      .single(); // .single() asegura que devuelva un solo objeto y no un arreglo

    if (error) {
      console.error('Error al obtener la película:', error);
      return null;
    }
    return data;
  }
}
