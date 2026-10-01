import { Injectable, signal } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../environments/environment'; // Asegurate de que esta ruta sea la correcta
import { AlertaService } from '../services/alerta.service'; // <-- Importamos el servicio

@Injectable({
  providedIn: 'root'
})
export class SupabaseService {
  private supabase: SupabaseClient;
  public usuarioActual: any = null;
  precioComboDestacado = signal<number>(5000);
  descuentoGlobal = signal<number>(20);
  descuentoEdad = signal<number>(0);
  edadMinima = signal<number>(50);
  // Precios y Puntos de Entradas
  precioComun = signal<number>(16000);
  puntosComun = signal<number>(32000);
  precioVip = signal<number>(25000);
  puntosVip = signal<number>(50000);
  precioDisca = signal<number>(8000);
  puntosDisca = signal<number>(16000);
  carrito = signal({
    pelicula: null as any,
    dia: '', 
    formato: '',
    idioma: '',
    horario: '',
    sala: 'Sala 1', // Por defecto o dinámico
    entradasComunes: 0,
    precioComun: 5000, // Precio de ejemplo
    entradasVip: 0,
    precioVip: 7000,   // Precio de ejemplo
    candy: [] as any[],
    esPreventa: false
  });

  obtenerPuntosDeEntrada(tipo: 'comun' | 'vip' | 'disca'): number {
    if (tipo === 'comun') return this.puntosComun();
    if (tipo === 'vip') return this.puntosVip();
    return this.puntosDisca();
  }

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
  
  async actualizarPrecioCombo(nuevoPrecio: number) {
    // 1. Guardamos el nuevo precio en la base de datos (tabla configuraciones, id 1)
    const { error } = await this.supabase
      .from('configuraciones')
      .update({ precio_combo_destacado: nuevoPrecio }) // Asegurate de que esta columna exista en tu tabla
      .eq('id', 1);

    if (error) {
      console.error('Error al guardar el precio del combo en Supabase:', error);
      throw error; // Lanzamos el error para que el panel lo atrape
    }

    // 2. Si se guardó bien en la BD, actualizamos la Signal local para que la UI reaccione
    this.precioComboDestacado.set(nuevoPrecio);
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

  // Verifica si el usuario ya tiene tickets comprados
  async verificarPrimeraCompra(usuarioId: string): Promise<boolean> {
    if (!usuarioId) return false;
    
    const { data, error } = await this.supabase
      .from('tickets')
      .select('id')
      .eq('usuario_id', usuarioId)
      .limit(1); // Solo necesitamos saber si existe al menos 1

    if (error) {
      console.error('Error verificando primera compra:', error);
      return false;
    }
    
    // Si el arreglo está vacío (length === 0), significa que es su primera compra
    return data.length === 0;
  }
  // ==========================================
  // METODOS ABM PARA CANDY Y STORAGE (Clases 6 y 7)
  // ==========================================

  // Sube la foto al bucket y devuelve la URL pública
  async subirImagenCandy(file: File): Promise<string | null> {
    const fileExt = file.name.split('.').pop();
    const fileName = `${Math.random()}.${fileExt}`; // Nombre aleatorio para no sobreescribir
    const filePath = `productos/${fileName}`;

    const { error } = await this.supabase.storage
      .from('candy-images')
      .upload(filePath, file);

    if (error) {
      console.error('Error subiendo imagen:', error);
      return null;
    }

    // Obtenemos la URL final para guardarla en la tabla
    const { data } = this.supabase.storage.from('candy-images').getPublicUrl(filePath);
    return data.publicUrl;
  }

  // Agrega un producto nuevo
  async agregarProductoCandy(producto: any) {
    const { error } = await this.supabase.from('productos_candy').insert([producto]);
    if (error) throw error;
    return true;
  }

  // Actualiza un producto existente
  async actualizarProductoCandy(id: number, producto: any) {
    const { error } = await this.supabase.from('productos_candy').update(producto).eq('id', id);
    if (error) throw error;
    return true;
  }

  // Elimina un producto
  async eliminarProductoCandy(id: number) {
    const { error } = await this.supabase.from('productos_candy').delete().eq('id', id);
    if (error) throw error;
    return true;
  }

async cargarConfiguraciones() {
    // Le agregamos <any> para que Typescript no llore por las columnas nuevas
    const { data, error } = await this.supabase
      .from('configuraciones')
      .select<any, any>('descuento_primera_compra, descuento_edad, edad_minima, precio_comun, puntos_comun, precio_vip, puntos_vip, precio_discapacitados, puntos_discapacitados, precio_combo_destacado') 
      .eq('id', 1)
      .single();

    if (!error && data) {
      this.descuentoGlobal.set(data.descuento_primera_compra || 0);
      this.descuentoEdad.set(data.descuento_edad || 0);
      this.edadMinima.set(data.edad_minima || 50);
      
      if (data.precio_comun) this.precioComun.set(data.precio_comun);
      if (data.puntos_comun) this.puntosComun.set(data.puntos_comun);
      if (data.precio_vip) this.precioVip.set(data.precio_vip);
      if (data.puntos_vip) this.puntosVip.set(data.puntos_vip);
      if (data.precio_discapacitados) this.precioDisca.set(data.precio_discapacitados);
      if (data.puntos_discapacitados) this.puntosDisca.set(data.puntos_discapacitados);
      
      // Con el "any" de arriba, esta línea ya no va a tirar error rojo en VS Code
      if (data.precio_combo_destacado) this.precioComboDestacado.set(data.precio_combo_destacado);
    }
  }

  async actualizarPreciosEntradas(datos: any) {
    const { error } = await this.supabase
      .from('configuraciones')
      .update(datos)
      .eq('id', 1);

    if (error) throw error;
    
    // Actualizamos las Signals locales
    this.precioComun.set(datos.precio_comun);
    this.puntosComun.set(datos.puntos_comun);
    this.precioVip.set(datos.precio_vip);
    this.puntosVip.set(datos.puntos_vip);
    this.precioDisca.set(datos.precio_disca);
    this.puntosDisca.set(datos.puntos_disca);
  }

  async actualizarDescuentoEdad(porcentaje: number, edad: number) {
    const { error } = await this.supabase
      .from('configuraciones')
      .update({ descuento_edad: porcentaje, edad_minima: edad })
      .eq('id', 1);

    if (error) {
      // ESTO NOS DIRÁ EXACTAMENTE QUÉ ESTÁ FALLANDO
      console.error('Error detallado de Supabase:', error); 
      throw error;
    }
    
    this.descuentoEdad.set(porcentaje);
    this.edadMinima.set(edad);
  }

  async actualizarDescuentoGlobal(nuevoDescuento: number) {
    const { error } = await this.supabase
      .from('configuraciones')
      .update({ descuento_primera_compra: nuevoDescuento })
      .eq('id', 1);

    if (error) throw error;
    
    // Si se guardó en la base de datos, actualizamos la Signal
    this.descuentoGlobal.set(nuevoDescuento);
  }

  async sumarPuntosUsuario(userId: string, puntosGanados: number) {
    // 1. Traemos el perfil para saber cuántos puntos ya tenía
    const perfil = await this.getPerfilUsuario(userId);
    const puntosActuales = perfil?.puntos || 0;
    
    // 2. Calculamos el nuevo total
    const nuevoTotal = puntosActuales + puntosGanados;

    // 3. Actualizamos la base de datos
    const { error } = await this.supabase
      .from('Usuarios')
      .update({ puntos: nuevoTotal })
      .eq('id', userId);

    if (error) {
      console.error('Error al sumar puntos:', error);
      return false;
    }
    return true;
  }

  async getHistorialTickets(userId: string) {
    const { data, error } = await this.supabase
      .from('tickets')
      .select('*')
      .eq('usuario_id', userId)
      .order('fecha_compra', { ascending: false }); // <-- Cambiado a fecha_compra

    if (error) {
      console.error('Error obteniendo historial:', error);
      return [];
    }
    return data;
  }

  async cancelarTicketYDevolverCredito(ticketId: string, userId: string, monto: number) {
    // 1. Verificamos que el ticket exista y no esté cancelado
    const { data: ticketDb } = await this.supabase
      .from('tickets')
      .select('estado')
      .eq('id', ticketId)
      .single();

    if (ticketDb?.estado === 'cancelado') {
      throw new Error('Esta entrada ya fue cancelada previamente.');
    }

    // 2. Intentamos cancelar el ticket y OBLIGAMOS a que nos devuelva el resultado (.select)
    const { data: ticketActualizado, error: errorTicket } = await this.supabase
      .from('tickets')
      .update({ estado: 'cancelado' })
      .eq('id', ticketId)
      .select(); // <--- ESTO ES CLAVE

    if (errorTicket) throw errorTicket;

    // 3. ESCUDO: Si Supabase bloqueó el UPDATE por seguridad (RLS), la data vuelve vacía.
    if (!ticketActualizado || ticketActualizado.length === 0) {
      throw new Error('Bloqueo de seguridad (RLS): No tenés permiso para actualizar tickets en Supabase.');
    }

    // 4. Si pasamos el escudo, el ticket realmente se canceló. Le sumamos el crédito.
    const perfil = await this.getPerfilUsuario(userId);
    const creditoActual = perfil?.credito || 0;

    const { error: errorUsuario } = await this.supabase
      .from('Usuarios')
      .update({ credito: creditoActual + monto })
      .eq('id', userId);

    if (errorUsuario) throw errorUsuario;
    return true;
  }

  async getAllTicketsActivos() {
    const { data, error } = await this.supabase
      .from('tickets')
      .select('pelicula')
      .eq('estado', 'activo');

    if (error) {
      console.error('Error obteniendo todos los tickets:', error);
      return [];
    }
    return data;
  }

  // Busca una película de nuestra BD que se estrene en los próximos 7 días
  async getPeliculaEnPreventaLocal() {
    const { data: peliculas, error } = await this.supabase
      .from('peliculas')
      .select('*')
      .not('fecha_estreno', 'is', null);

    if (error || !peliculas) return null;

    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const limite = new Date();
    limite.setDate(hoy.getDate() + 7);
    limite.setHours(23, 59, 59, 999);

    const peliculaPreventa = peliculas.find(peli => {
      if (!peli.fecha_estreno) return false;
      // Parcheamos la fecha con T00:00:00 para no perderla por uso horario
      const fechaEstreno = new Date(peli.fecha_estreno + 'T00:00:00'); 
      return fechaEstreno >= hoy && fechaEstreno <= limite;
    });

    return peliculaPreventa || null; // Devuelve la película, o null si no hay ninguna
  }

  // ==========================================
  // METODOS DE PUNTOS Y CREDITOS (Fidelización)
  // ==========================================

  // Registra un movimiento en el historial de puntos
  async registrarHistorialPuntos(usuarioId: string, tipo: 'ganado' | 'canjeado', cantidad: number, descripcion: string) {
    const { error } = await this.supabase
      .from('historial_puntos')
      .insert([{ 
        usuario_id: usuarioId, 
        tipo: tipo, 
        cantidad: cantidad, 
        descripcion: descripcion 
      }]);
      
    if (error) console.error('Error al registrar historial de puntos:', error);
  }

  // Resta los puntos y créditos que el usuario decidió gastar en su compra
  async descontarSaldos(usuarioId: string, puntosUsados: number, creditoUsado: number) {
    const perfil = await this.getPerfilUsuario(usuarioId);
    if (!perfil) return;

    const puntosRestantes = (perfil.puntos || 0) - puntosUsados;
    const creditoRestante = (perfil.credito || 0) - creditoUsado;

    const { error } = await this.supabase
      .from('Usuarios')
      .update({ 
        puntos: puntosRestantes >= 0 ? puntosRestantes : 0,
        credito: creditoRestante >= 0 ? creditoRestante : 0
      })
      .eq('id', usuarioId);

    if (error) throw error;
  }

  // Trae el historial de movimientos de puntos de un usuario
  async getHistorialPuntos(usuarioId: string) {
    const { data, error } = await this.supabase
      .from('historial_puntos')
      .select('*')
      .eq('usuario_id', usuarioId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error obteniendo historial de puntos:', error);
      return [];
    }
    return data;
  }

  async getReporteFacturacion() {
    const { data, error } = await this.supabase
      .from('tickets')
      .select('*')
      .neq('estado', 'cancelado') // Ignoramos las entradas reembolsadas
      .order('fecha_compra', { ascending: false }); 

    if (error) {
      console.error('Error obteniendo facturación:', error);
      return [];
    }
    return data;
  }

  async eliminarPelicula(id: number) {
    const { error } = await this.supabase
      .from('peliculas')
      .delete()
      .eq('id', id);

    if (error) throw error;
    return true;
  }

  // ==========================================
  // METODOS DE RESEÑAS
  // ==========================================
  async getResenasPorPelicula(titulo: string) {
    const { data, error } = await this.supabase
      .from('resenas')
      .select('*')
      .eq('pelicula', titulo)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error obteniendo reseñas:', error);
      return [];
    }
    return data;
  }

  async insertarResena(resena: any) {
    const { error } = await this.supabase.from('resenas').insert([resena]);
    if (error) throw error;
    return true;
  }

  async getResenasPorUsuario(usuarioId: string) {
    const { data, error } = await this.supabase
      .from('resenas')
      .select('*')
      .eq('usuario_id', usuarioId);

    if (error) {
      console.error('Error obteniendo reseñas del usuario:', error);
      return [];
    }
    return data;
  }
    
}


