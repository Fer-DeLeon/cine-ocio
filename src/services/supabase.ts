import { Injectable, signal } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../environments/environment'; // Asegurate de que esta ruta sea la correcta


@Injectable({
  providedIn: 'root'
})
export class SupabaseService {
  private supabase: SupabaseClient;
  public usuarioActual: any = null;
  precioComboDestacado = signal<number>(5000);
  carrito = signal({
    pelicula: null as any,
    formato: '',
    idioma: '',
    horario: '',
    sala: 'Sala 1', // Por defecto o dinámico
    entradasComunes: 0,
    precioComun: 5000, // Precio de ejemplo
    entradasVip: 0,
    precioVip: 7000,   // Precio de ejemplo
    candy: [] as any[]
  });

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
      .select('*') // EL ASTERISCO ES CLAVE: Le dice a Supabase "traé TODAS las columnas, incluido el rol"
      .eq('id', userId)
      .single();

    if (error) {
      console.error('Error obteniendo perfil:', error);
      return null;
    }
    
    // ESTA LÍNEA ES FUNDAMENTAL: Guarda el perfil en la memoria para que el menú lo pueda leer
    this.usuarioActual = data;
    
    return data;
  }
  get rolDelUsuario() {
    return this.usuarioActual?.rol || 'cliente';
  }
  // Actualiza la columna JSON de la película
  async actualizarFunciones(peliculaId: string, funciones: any[]) {
    const { error } = await this.supabase
      .from('peliculas')
      .update({ funciones: funciones })
      .eq('id', peliculaId);
      
    if (error) throw error;
    return true;
  }
  
  actualizarPrecioCombo(nuevoPrecio: number) {
    this.precioComboDestacado.set(nuevoPrecio);
    // 💡 FUTURO: Acá agregarás el código para hacer el UPDATE en la tabla de Supabase
  }

  async getProductosCandy() {
    const { data, error } = await this.supabase
      .from('productos_candy')
      .select('*');

    if (error) {
      console.error('Error obteniendo productos del candy:', error);
      return [];
    }
    return data;
  }

  async generarTicketBd(datosTicket: any) {
    const { data, error } = await this.supabase
      .from('tickets')
      .insert([datosTicket])
      .select('id') // Pedimos que nos devuelva el ID generado
      .single();

    if (error) {
      console.error('Error al generar ticket:', error);
      return null;
    }
    return data.id;
  }
    
}


