import { Injectable, signal } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../environments/environment'; 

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
    sala: 'Sala 1',
    entradasComunes: 0,
    precioComun: 5000,
    entradasVip: 0,
    precioVip: 7000,
    candy: [] as any[],
    esPreventa: false
  });

  constructor() {
    this.supabase = createClient(environment.SUPABASE_URL, environment.SUPABASE_KEY);
  }

  // CONFIGURACIONES 
  async cargarConfiguraciones() {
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
      if (data.precio_combo_destacado) this.precioComboDestacado.set(data.precio_combo_destacado);
    }
  }

  async actualizarDescuentoGlobal(nuevoDescuento: number) {
    const { error } = await this.supabase.from('configuraciones').update({ descuento_primera_compra: nuevoDescuento }).eq('id', 1);
    if (error) throw error;
    this.descuentoGlobal.set(nuevoDescuento);
  }

  async actualizarDescuentoEdad(porcentaje: number, edad: number) {
    const { error } = await this.supabase.from('configuraciones').update({ descuento_edad: porcentaje, edad_minima: edad }).eq('id', 1);
    if (error) throw error;
    this.descuentoEdad.set(porcentaje);
    this.edadMinima.set(edad);
  }

  async actualizarPreciosEntradas(datos: any) {
    const { error } = await this.supabase.from('configuraciones').update(datos).eq('id', 1);
    if (error) throw error;
    this.precioComun.set(datos.precio_comun);
    this.puntosComun.set(datos.puntos_comun);
    this.precioVip.set(datos.precio_vip);
    this.puntosVip.set(datos.puntos_vip);
    this.precioDisca.set(datos.precio_disca);
    this.puntosDisca.set(datos.puntos_disca);
  }

  async actualizarPrecioCombo(nuevoPrecio: number) {
    const { error } = await this.supabase.from('configuraciones').update({ precio_combo_destacado: nuevoPrecio }).eq('id', 1);
    if (error) throw error;
    this.precioComboDestacado.set(nuevoPrecio);
  }

  // USUARIOS Y AUTENTICACIÓN
  async iniciarSesion(email: string, password: string) {
    const { data, error } = await this.supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  }

  async registrarUsuario(email: string, password: string, datosPersonales: any) {
    const { data: authData, error: authError } = await this.supabase.auth.signUp({ email, password });
    if (authError) throw authError;

    if (authData.user) {
      const { error: dbError } = await this.supabase.from('Usuarios').insert([{
        id: authData.user.id,
        nombre: datosPersonales.nombre,
        apellido: datosPersonales.apellido,
        fecha_nacimiento: datosPersonales.fechaNacimiento,
        tipo_sangre: datosPersonales.tipoSangre,
        color_ojos: datosPersonales.colorOjos,
        dias_vacaciones: datosPersonales.diasVacaciones
      }]);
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

  async getPerfilUsuario(userId: string) {
    const { data, error } = await this.supabase.from('Usuarios').select('*').eq('id', userId).single();
    if (error) return null;
    this.usuarioActual = data;
    return data;
  }

  get rolDelUsuario() {
    return this.usuarioActual?.rol || 'cliente';
  }

  // PELÍCULAS
  async getPeliculas() {
    const { data, error } = await this.supabase.from('peliculas').select('*');
    if (error) return [];
    return data;
  }

  async getPeliculaById(id: string) {
    const { data, error } = await this.supabase.from('peliculas').select('*').eq('id', id).single();
    if (error) return null;
    return data;
  }

  async insertarPelicula(pelicula: any) {
    const { error } = await this.supabase.from('peliculas').insert([pelicula]);
    return !error;
  }

  async eliminarPelicula(id: number) {
    const { error } = await this.supabase.from('peliculas').delete().eq('id', id);
    if (error) throw error;
    return true;
  }

  async actualizarFunciones(peliculaId: string, funciones: any[]) {
    const { error } = await this.supabase.from('peliculas').update({ funciones: funciones }).eq('id', peliculaId);
    if (error) throw error;
    return true;
  }

  async getPeliculaEnPreventaLocal() {
    const { data: peliculas, error } = await this.supabase.from('peliculas').select('*').not('fecha_estreno', 'is', null);
    if (error || !peliculas) return null;

    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const limite = new Date();
    limite.setDate(hoy.getDate() + 7);
    limite.setHours(23, 59, 59, 999);

    const peliculaPreventa = peliculas.find(peli => {
      if (!peli.fecha_estreno) return false;
      const fechaEstreno = new Date(peli.fecha_estreno + 'T00:00:00'); 
      return fechaEstreno >= hoy && fechaEstreno <= limite;
    });
    return peliculaPreventa || null; 
  }

  // PRODUCTOS CANDY
  async getProductosCandy() {
    const { data, error } = await this.supabase.from('productos_candy').select('*');
    if (error) return [];
    return data;
  }

  async agregarProductoCandy(producto: any) {
    const { error } = await this.supabase.from('productos_candy').insert([producto]);
    if (error) throw error;
    return true;
  }

  async actualizarProductoCandy(id: number, producto: any) {
    const { error } = await this.supabase.from('productos_candy').update(producto).eq('id', id);
    if (error) throw error;
    return true;
  }

  async eliminarProductoCandy(id: number) {
    const { error } = await this.supabase.from('productos_candy').delete().eq('id', id);
    if (error) throw error;
    return true;
  }

  async subirImagenCandy(file: File): Promise<string | null> {
    const fileExt = file.name.split('.').pop();
    const fileName = `${Math.random()}.${fileExt}`; 
    const filePath = `productos/${fileName}`;

    const { error } = await this.supabase.storage.from('candy-images').upload(filePath, file);
    if (error) return null;

    const { data } = this.supabase.storage.from('candy-images').getPublicUrl(filePath);
    return data.publicUrl;
  }


  // TICKETS Y FACTURACIÓN
  async generarTicketBd(datosTicket: any) {
    const { data, error } = await this.supabase.from('tickets').insert([datosTicket]).select('id').single();
    if (error) return null;
    return data.id;
  }

  async getAllTicketsActivos() {
    const { data, error } = await this.supabase.from('tickets').select('pelicula').eq('estado', 'activo');
    if (error) return [];
    return data;
  }

  async getHistorialTickets(userId: string) {
    const { data, error } = await this.supabase.from('tickets').select('*').eq('usuario_id', userId).order('fecha_compra', { ascending: false });
    if (error) return [];
    return data;
  }

  async getReporteFacturacion() {
    const { data, error } = await this.supabase.from('tickets').select('*').neq('estado', 'cancelado').order('fecha_compra', { ascending: false }); 
    if (error) return [];
    return data;
  }

  async cancelarTicketYDevolverCredito(ticketId: string, userId: string, monto: number) {
    const { data: ticketDb } = await this.supabase.from('tickets').select('estado').eq('id', ticketId).single();
    if (ticketDb?.estado === 'cancelado') throw new Error('Esta entrada ya fue cancelada previamente.');

    const { data: ticketActualizado, error: errorTicket } = await this.supabase.from('tickets').update({ estado: 'cancelado' }).eq('id', ticketId).select(); 
    if (errorTicket) throw errorTicket;
    if (!ticketActualizado || ticketActualizado.length === 0) throw new Error('Bloqueo de seguridad.');

    const perfil = await this.getPerfilUsuario(userId);
    const creditoActual = perfil?.credito || 0;
    const { error: errorUsuario } = await this.supabase.from('Usuarios').update({ credito: creditoActual + monto }).eq('id', userId);
    if (errorUsuario) throw errorUsuario;
    return true;
  }


  // Puntos y Créditos
  obtenerPuntosDeEntrada(tipo: 'comun' | 'vip' | 'disca'): number {
    if (tipo === 'comun') return this.puntosComun();
    if (tipo === 'vip') return this.puntosVip();
    return this.puntosDisca();
  }

  async verificarPrimeraCompra(usuarioId: string): Promise<boolean> {
    if (!usuarioId) return false;
    const { data, error } = await this.supabase.from('tickets').select('id').eq('usuario_id', usuarioId).limit(1);
    if (error) return false;
    return data.length === 0;
  }

  async sumarPuntosUsuario(usuarioId: string, puntosGanados: number) {
    const perfil = await this.getPerfilUsuario(usuarioId);
    const puntosActuales = perfil?.puntos || 0;
    const nuevoTotal = puntosActuales + puntosGanados;

    const { error } = await this.supabase.from('Usuarios').update({ puntos: nuevoTotal }).eq('id', usuarioId);
    return !error;
  }

  async descontarSaldos(usuarioId: string, puntosUsados: number, creditoUsado: number) {
    const perfil = await this.getPerfilUsuario(usuarioId);
    if (!perfil) return;

    const puntosRestantes = (perfil.puntos || 0) - puntosUsados;
    const creditoRestante = (perfil.credito || 0) - creditoUsado;

    const { error } = await this.supabase.from('Usuarios').update({ 
      puntos: puntosRestantes >= 0 ? puntosRestantes : 0,
      credito: creditoRestante >= 0 ? creditoRestante : 0
    }).eq('id', usuarioId);

    if (error) throw error;
  }

  async registrarHistorialPuntos(usuarioId: string, tipo: 'ganado' | 'canjeado', cantidad: number, descripcion: string) {
    await this.supabase.from('historial_puntos').insert([{ usuario_id: usuarioId, tipo: tipo, cantidad: cantidad, descripcion: descripcion }]);
  }

  async getHistorialPuntos(usuarioId: string) {
    const { data, error } = await this.supabase.from('historial_puntos').select('*').eq('usuario_id', usuarioId).order('created_at', { ascending: false });
    if (error) return [];
    return data;
  }


  // RESEÑAS

  async getResenasPorPelicula(titulo: string) {
    const { data, error } = await this.supabase.from('resenas').select('*').eq('pelicula', titulo).order('created_at', { ascending: false });
    if (error) return [];
    return data;
  }

  async getResenasPorUsuario(usuarioId: string) {
    const { data, error } = await this.supabase.from('resenas').select('*').eq('usuario_id', usuarioId);
    if (error) return [];
    return data;
  }

  async insertarResena(resena: any) {
    const { error } = await this.supabase.from('resenas').insert([resena]);
    if (error) throw error;
    return true;
  }
}

