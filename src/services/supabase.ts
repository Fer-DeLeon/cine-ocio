import { Injectable, signal, inject } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../environments/environment'; 
import { SpinnerService } from './spinner.service';
import { SwPush } from '@angular/service-worker';

@Injectable({
  providedIn: 'root'
})

export class SupabaseService {
  private spinner = inject(SpinnerService);
  private supabase: SupabaseClient;
  private swPush = inject(SwPush);
  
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
    precioComun: 0,
    entradasVip: 0,
    precioVip: 0,
    entradasDisca: 0, 
    precioDisca: 0, 
    candy: [] as any[],
    esPreventa: false,
    asientosSeleccionados: [] as string[]
  });

  constructor() {
    this.supabase = createClient(environment.SUPABASE_URL, environment.SUPABASE_KEY);
  }

  public get Sup() {
    return this.supabase;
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


  private verificarGuardado(data: any[] | null, error: any) {
    if (error) throw error;
    if (!data || data.length === 0) {
      throw new Error('No se guardó ningún cambio: no tenés permiso para modificar esto (revisar políticas RLS).');
    }
  }

  async actualizarDescuentoGlobal(nuevoDescuento: number) {
    const { data, error } = await this.supabase.from('configuraciones').update({ descuento_primera_compra: nuevoDescuento }).eq('id', 1).select('id');
    this.verificarGuardado(data, error);
    await this.registrarActividad(`Cambió el descuento de 1ra compra a ${nuevoDescuento}%`);
    this.descuentoGlobal.set(nuevoDescuento);
  }

  async actualizarDescuentoEdad(porcentaje: number, edad: number) {
    const { data, error } = await this.supabase.from('configuraciones').update({ descuento_edad: porcentaje, edad_minima: edad }).eq('id', 1).select('id');
    this.verificarGuardado(data, error);
    await this.registrarActividad(`Cambió el descuento por edad a ${porcentaje}% para mayores de ${edad}`);
    this.descuentoEdad.set(porcentaje);
    this.edadMinima.set(edad);
  }

  async actualizarPreciosEntradas(datos: any) {
    const { data, error } = await this.supabase.from('configuraciones').update(datos).eq('id', 1).select('id');
    this.verificarGuardado(data, error);
    await this.registrarActividad(`Actualizó los precios generales de las entradas`);
    this.precioComun.set(datos.precio_comun);
    this.puntosComun.set(datos.puntos_comun);
    this.precioVip.set(datos.precio_vip);
    this.puntosVip.set(datos.puntos_vip);
    this.precioDisca.set(datos.precio_discapacitados);
    this.puntosDisca.set(datos.puntos_discapacitados);
  }

  async actualizarPrecioCombo(nuevoPrecio: number) {
    const { data, error } = await this.supabase.from('configuraciones').update({ precio_combo_destacado: nuevoPrecio }).eq('id', 1).select('id');
    this.verificarGuardado(data, error);
    this.precioComboDestacado.set(nuevoPrecio);
    await this.registrarActividad(`Modificó el precio del combo destacado a $${nuevoPrecio}`);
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
        email: email,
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
    this.usuarioActual = null;
    this.permisos.set(new Set());
    this.rolPermisosCargado = null;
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
    await this.cargarPermisos();
    return data;
  }

  get rolDelUsuario() {
    return this.usuarioActual?.rol || 'cliente';
  }

  static readonly DIAS_PREVENTA = 7;

  static readonly TODOS_LOS_PERMISOS =['cartelera', 'salas', 'candy', 'precios', 'facturacion', 'validar'];

  permisos = signal<Set<string>>(new Set());
  private rolPermisosCargado: string | null = null;

  /** Carga los permisos del rol del usuario actual (solo si cambió el rol). */
  async cargarPermisos(forzar = false) {
    const rol = this.usuarioActual?.rol || null;
    if (!forzar && rol === this.rolPermisosCargado) return;
    this.rolPermisosCargado = rol;

    if (!rol) {
      this.permisos.set(new Set());
      return;
    }
    if (rol === 'admin') {
      this.permisos.set(new Set(SupabaseService.TODOS_LOS_PERMISOS));
      return;
    }

    const { data, error } = await this.supabase.from('rol_permisos').select('permiso').eq('rol', rol);
    if (error) {
      console.error('Error cargando permisos del rol:', error);
      this.permisos.set(new Set());
      return;
    }
    this.permisos.set(new Set(data.map((fila: any) => fila.permiso)));
  }

  /** ¿El usuario actual tiene este permiso? */
  tienePermiso(permiso: string): boolean {
    return this.permisos().has(permiso);
  }

  /** ¿Tiene al menos uno de estos permisos? */
  tieneAlgunPermiso(permisos: string[]): boolean {
    return permisos.some(p => this.permisos().has(p));
  }

  async getRoles() {
    const { data, error } = await this.supabase.from('roles').select('*').order('orden');
    if (error) return [];
    return data;
  }

  static readonly ROLES_BASE = ['admin', 'supervisor', 'controlador_cartelera', 'gerente_precios', 'facturacion', 'empleado', 'cliente'];

  async crearRol(etiqueta: string) {
    const nombreVisible = (etiqueta || '').trim().replace(/\s+/g, ' ');
    if (nombreVisible.length < 3) throw new Error('El nombre del rol debe tener al menos 3 letras.');
    if (nombreVisible.length > 40) throw new Error('El nombre del rol no puede superar los 40 caracteres.');

    const identificador = nombreVisible
      .normalize('NFD').replace(/[̀-ͯ]/g, '')   // saca tildes
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')                        // espacios y símbolos
      .replace(/^_+|_+$/g, '');
    if (!identificador) throw new Error('El nombre del rol tiene que tener letras o números.');

    const roles = await this.getRoles();
    const repetido = roles.some((r: any) =>
      r.nombre === identificador || String(r.etiqueta).toLowerCase() === nombreVisible.toLowerCase()
    );
    if (repetido) throw new Error(`Ya existe un rol llamado "${nombreVisible}".`);

    const orden = Math.max(0, ...roles.map((r: any) => Number(r.orden) || 0)) + 1;
    const { error } = await this.supabase.from('roles').insert([{ nombre: identificador, etiqueta: nombreVisible, orden }]);
    if (error) throw error;

    await this.registrarActividad(`Creó el rol nuevo "${nombreVisible}"`);
    return { nombre: identificador, etiqueta: nombreVisible };
  }

  async getCatalogoPermisos() {
    const { data, error } = await this.supabase.from('permisos').select('*').order('orden');
    if (error) return [];
    return data;
  }

  async getTodosLosRolPermisos() {
    const { data, error } = await this.supabase.from('rol_permisos').select('rol, permiso');
    if (error) return [];
    return data;
  }

  /** Reemplaza los permisos de un rol: borra los que se desmarcaron y agrega los nuevos. */
  async guardarPermisosDeRol(rol: string, permisosNuevos: string[], etiquetaRol: string) {
    const { data: actuales, error: errorLectura } = await this.supabase
      .from('rol_permisos').select('permiso').eq('rol', rol);
    if (errorLectura) throw errorLectura;

    const antes = new Set((actuales || []).map((f: any) => f.permiso));
    const despues = new Set(permisosNuevos);

    const aQuitar = [...antes].filter(p => !despues.has(p));
    const aAgregar = [...despues].filter(p => !antes.has(p));

    if (aQuitar.length > 0) {
      const { error } = await this.supabase.from('rol_permisos').delete().eq('rol', rol).in('permiso', aQuitar);
      if (error) throw error;
    }
    if (aAgregar.length > 0) {
      const { error } = await this.supabase.from('rol_permisos').insert(aAgregar.map(p => ({ rol, permiso: p })));
      if (error) throw error;
    }

    if (aQuitar.length > 0 || aAgregar.length > 0) {
      const detalle = [
        aAgregar.length ? `agregó: ${aAgregar.join(', ')}` : '',
        aQuitar.length ? `quitó: ${aQuitar.join(', ')}` : ''
      ].filter(Boolean).join(' / ');
      await this.registrarActividad(`Modificó los permisos del rol ${etiquetaRol} (${detalle})`);
    }
    return { agregados: aAgregar.length, quitados: aQuitar.length };
  }


  // PELÍCULAS
  async getPeliculas() {
    this.spinner.mostrar()
    try {
    const { data, error } = await this.supabase.from('peliculas').select('*');
    if (error) return [];
    return data;
    } finally { 
      this.spinner.ocultar();
    }
  }

  async getPeliculaById(id: string) {
    this.spinner.mostrar()
    try {
    const { data, error } = await this.supabase.from('peliculas').select('*').eq('id', id).single();
    if (error) return null;
    return data;
    } finally { 
      this.spinner.ocultar();
    }
  }

  async insertarPelicula(pelicula: any) {
    const { error } = await this.supabase.from('peliculas').insert([pelicula]);
    if (!error) {
      await this.registrarActividad(`Agregó la película "${pelicula.titulo}" a la cartelera`);
    }
    return !error;
  }
  
  /** ¿Ya existe una película con ese título? (sin distinguir mayúsculas) */
  async existePeliculaConTitulo(titulo: string): Promise<boolean> {
    const { data } = await this.supabase.from('peliculas').select('id').ilike('titulo', titulo.trim()).limit(1);
    return !!data && data.length > 0;
  }

  /** Crea una película cargada a mano (sin TMDB). Devuelve su id para seguir con los horarios. */
  async crearPeliculaManual(pelicula: any): Promise<number> {
    const { data, error } = await this.supabase.from('peliculas').insert([pelicula]).select('id').single();
    if (error) throw error;
    await this.registrarActividad(`Creó desde cero la película "${pelicula.titulo}"`);
    return data.id;
  }

  /** Sube el póster o el banner de una película al bucket "peliculas-imagenes" y devuelve la URL pública. */
  async subirImagenPelicula(file: File, carpeta: 'posters' | 'banners'): Promise<string> {
    const extension = file.name.split('.').pop();
    const ruta = `${carpeta}/${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;
    const { error } = await this.supabase.storage.from('peliculas-imagenes').upload(ruta, file);
    if (error) {
      console.error('Error al subir la imagen de la película:', error);
      throw new Error('No se pudo subir la imagen. Revisá que exista el bucket "peliculas-imagenes" y sus permisos.');
    }
    const { data } = this.supabase.storage.from('peliculas-imagenes').getPublicUrl(ruta);
    return data.publicUrl;
  }

  async eliminarPelicula(id: number) {
    const { error } = await this.supabase.from('peliculas').delete().eq('id', id);
    if (error) throw error;
    await this.registrarActividad(`Eliminó la película ID: ${id}`);
    return true;
  }

  async actualizarFunciones(peliculaId: string, funciones: any[]) {
    const { error } = await this.supabase.from('peliculas').update({ funciones: funciones }).eq('id', peliculaId);
    if (error) throw error;
    await this.registrarActividad(`Modificó los horarios/funciones de la película ID: ${peliculaId}`);
    return true;
  }

  async getPeliculaEnPreventaLocal() {
    this.spinner.mostrar()
    try {
    const { data: peliculas, error } = await this.supabase
      .from('peliculas')
      .select('*')
      .not('fecha_estreno', 'is', null);

    if (error || !peliculas) return null;

    const manana = new Date();
    manana.setDate(manana.getDate() + 1);
    manana.setHours(0, 0, 0, 0);

    const limite = new Date();
    limite.setDate(limite.getDate() + 7);
    limite.setHours(23, 59, 59, 999);

    const peliculaPreventa = peliculas.find(peli => {
      if (!peli.fecha_estreno) return false;
      const fechaEstreno = new Date(peli.fecha_estreno + 'T00:00:00'); 
      return fechaEstreno >= manana && fechaEstreno <= limite;
    });

    return peliculaPreventa || null; 
    } finally { 
      this.spinner.ocultar();
    }
  }


  // PRODUCTOS CANDY
  async getProductosCandy() {
    this.spinner.mostrar()
    try {
    const { data, error } = await this.supabase.from('productos_candy').select('*');
    if (error) return [];
    return data;
    } finally { 
      this.spinner.ocultar();
    }
  }

  async agregarProductoCandy(producto: any) {
    const { error } = await this.supabase.from('productos_candy').insert([producto]);
    if (error) {
      console.error('Error de Supabase al agregar producto:', error);
      throw error;
    }
    await this.registrarActividad(`Agregó un nuevo producto al Candy: ${producto.nombre}`);
    return true;
  }

  async actualizarProductoCandy(id: number, producto: any) {
    const { data, error } = await this.supabase.from('productos_candy').update(producto).eq('id', id).select('id');
    if (error) throw error;
    if (!data || data.length === 0) throw new Error('No se modificó ningún producto (revisar permisos RLS de productos_candy).');
    await this.registrarActividad(`Modificó el producto del Candy ID: ${id}`);
    return true;
  }

  async eliminarProductoCandy(id: number) {
    const { error } = await this.supabase.from('productos_candy').delete().eq('id', id);
    if (error) throw error;
    await this.registrarActividad(`Eliminó un producto del Candy ID: ${id}`);
    return true;
  }

  async subirImagenCandy(file: File): Promise<string | null> {
    const fileExt = file.name.split('.').pop();
    const fileName = `${Math.random()}.${fileExt}`; 
    const filePath = `productos/${fileName}`;
    const { error } = await this.supabase.storage.from('candy-imagenes').upload(filePath, file);
    
    if (error) {
      console.error('Error detallado al subir la imagen al Bucket:', error);
      return null;
    }

    const { data } = this.supabase.storage.from('candy-imagenes').getPublicUrl(filePath);
    return data.publicUrl;
  } 


  // TICKETS Y FACTURACIÓN
  async generarTicketBd(datosTicket: any) {
    const { data, error } = await this.supabase.from('tickets').insert([datosTicket]).select('id').single();
    if (error) return null;
    return data.id;
  }


  /** Edad mínima según la clasificación de la película ('+13', '+18', 'ATP'...). 0 = sin restricción. */
  /** Edad en años cumplidos a partir de 'YYYY-MM-DD'. Devuelve null si no hay fecha. */
  calcularEdad(fechaNacimiento: string | null | undefined): number | null {
    if (!fechaNacimiento) return null;
    const [anio, mes, dia] = String(fechaNacimiento).slice(0, 10).split('-').map(Number);
    if (!anio || !mes || !dia) return null;
    const hoy = new Date();
    let edad = hoy.getFullYear() - anio;
    // Si todavía no cumplió años este año, resta uno
    if (hoy.getMonth() + 1 < mes || (hoy.getMonth() + 1 === mes && hoy.getDate() < dia)) edad--;
    return edad;
  }

  edadMinimaPelicula(pelicula: any): number {
    const restriccion = String(pelicula?.restriccion_edad || '').replace('+', '').trim();
    const edad = parseInt(restriccion, 10);
    return isNaN(edad) ? 0 : edad;
  }

  /** Cantidad de entradas (butacas) de un ticket. Las butacas se guardan como "A1, A2, A3". */
  contarEntradas(ticket: any): number {
    if (!ticket?.butacas) return 1;   // tickets viejos sin butacas: cuentan como 1
    return String(ticket.butacas).split(',').map(b => b.trim()).filter(b => b !== '').length || 1;
  }

  async getAllTicketsActivos() {
    const { data, error } = await this.supabase.from('tickets').select('pelicula, butacas').eq('estado', 'activo');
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
    const { data: ticketDb } = await this.supabase.from('tickets').select('estado, pelicula, fecha_funcion, horario, sala, butacas').eq('id', ticketId).single();
    
    if (!ticketDb) throw new Error('No se encontró el ticket en la base de datos.');
    if (ticketDb.estado === 'cancelado') throw new Error('Esta entrada ya fue cancelada previamente.');

    const { data: ticketActualizado, error: errorTicket } = await this.supabase.from('tickets').update({ estado: 'cancelado' }).eq('id', ticketId).select(); 
    if (errorTicket) throw errorTicket;
    if (!ticketActualizado || ticketActualizado.length === 0) throw new Error('Bloqueo de seguridad.');

    const perfil = await this.getPerfilUsuario(userId);
    const creditoActual = perfil?.credito || 0;
    const { error: errorUsuario } = await this.supabase.from('Usuarios').update({ credito: creditoActual + monto }).eq('id', userId);
    if (errorUsuario) throw errorUsuario;

    // Liberar las butacas del ticket (una fila por butaca)
    const butacasDelTicket = String(ticketDb.butacas || '').split(',').map((b: string) => b.trim()).filter((b: string) => b);
    const butacasBorradas = await this.liberarAsientos(
      { pelicula: ticketDb.pelicula, dia: ticketDb.fecha_funcion, horario: ticketDb.horario, sala: ticketDb.sala },
      butacasDelTicket
    );
    if (butacasBorradas.length === 0) {
      console.warn('Alerta: Supabase no borró ninguna butaca. Revisar permisos RLS (DELETE) en asientos_ocupados.');
    }

    if (ticketDb) {
      const { data: primeroEnEspera } = await this.supabase
        .from('lista_espera')
        .select('*')
        .eq('pelicula', ticketDb.pelicula)
        .eq('dia', ticketDb.fecha_funcion)
        .eq('horario', ticketDb.horario)
        .eq('sala', ticketDb.sala)
        .eq('estado', 'en_espera')
        .order('fecha_registro', { ascending: true }) 
        .limit(1)
        .single();

      if (primeroEnEspera) {
        await this.supabase
          .from('lista_espera')
          .update({ 
            estado: 'notificado', 
            hora_notificacion: new Date().toISOString() 
          })
          .eq('id', primeroEnEspera.id);
          
        console.log('Avisando a la Edge Function sala_espera...');
        const respuestaEdge = await this.supabase.functions.invoke('sala_espera', {
          body: { usuario_id: primeroEnEspera.usuario_id, pelicula: primeroEnEspera.pelicula }
        });
        console.log('Resultado del Push:', respuestaEdge);
      }
    }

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
    this.spinner.mostrar();
    try {
    const { data, error } = await this.supabase.from('historial_puntos').select('*').eq('usuario_id', usuarioId).order('created_at', { ascending: false });
    if (error) return [];
    return data;
    } finally { 
      this.spinner.ocultar();
    }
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


  // METODOS DE SALAS Y ASIENTOS EN VIVO (Realtime)
  async getAsientosOcupados(pelicula: string, dia: string, horario: string, sala: string) {
    const { data, error } = await this.supabase
      .from('asientos_ocupados')
      .select('butaca_id')
      .eq('pelicula', pelicula)
      .eq('dia', dia)
      .eq('horario', horario)
      .eq('sala', sala);

    if (error) {
      console.error('Error obteniendo asientos:', error);
      return [];
    }
    
    let asientosLimpios: string[] = [];   // Desarmamos los textos agrupados ("A1, A2") en elementos individuales ['A1', 'A2']
    data.forEach(fila => {
      if (fila.butaca_id) {
        const separados = fila.butaca_id.split(',').map((b: string) => b.trim());
        asientosLimpios.push(...separados);
      }
    });
    return asientosLimpios; 
  } 

  async ocuparAsientos(funcion: { pelicula: string, dia: string, horario: string, sala: string }, butacas: string[]) {
    const filas = butacas.map(butaca => ({ ...funcion, butaca_id: butaca.trim() }));
    const { error } = await this.supabase.from('asientos_ocupados').insert(filas);
    if (error) throw error;
    return true;
  }

  /** Libera butacas de una función (cancelación o compra que falló). */
  async liberarAsientos(funcion: { pelicula: string, dia: string, horario: string, sala: string }, butacas: string[]) {
    const { data, error } = await this.supabase.from('asientos_ocupados')
      .delete()
      .eq('pelicula', funcion.pelicula)
      .eq('dia', funcion.dia)
      .eq('horario', funcion.horario)
      .eq('sala', funcion.sala)
      .in('butaca_id', butacas.map(b => b.trim()))
      .select();
    if (error) console.error('Error liberando butacas:', error);
    return data || [];
  }

  suscribirseAsientosEnVivo(
    alOcupar: (asiento: any) => void,
    alLiberar?: (asiento: any) => void
  ) {
    return this.supabase
      .channel('cambios-asientos')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'asientos_ocupados' },
        (payload) => alOcupar(payload.new)
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'asientos_ocupados' },
        (payload) => { if (alLiberar) alLiberar(payload.old); }
      )
      .subscribe();
  }

  removerSuscripcionRealtime(canal: any) {
    if (this.supabase) {
      this.supabase.removeChannel(canal);
    }
  }

  // ===== VALIDACIÓN DE ENTRADAS Y CANDY (por separado) =====
  // Escanear el QR solo BUSCA el ticket. Después el empleado valida la entrada y/o el candy con su botón.
  // - tickets.usado            → la entrada ya se usó para ingresar a la sala
  // - tickets.candy_entregado  → el candy ya se entregó en el mostrador

  async buscarTicketParaValidar(ticketId: string): Promise<{ exito: boolean, mensaje: string, ticket?: any }> {
    try {
      const { data: ticket, error } = await this.supabase
        .from('tickets')
        .select('*')
        .eq('id', ticketId)
        .single();

      if (error || !ticket) {
        return { exito: false, mensaje: 'Entrada no encontrada o código inválido.' };
      }
      if (ticket.estado === 'cancelado') {
        return { exito: false, mensaje: 'Esta entrada fue CANCELADA y se devolvió el dinero.' };
      }
      return { exito: true, mensaje: 'Ticket encontrado.', ticket };
    } catch (error) {
      console.error('Error buscando ticket:', error);
      return { exito: false, mensaje: 'Error de conexión al buscar la entrada.' };
    }
  }

  /** Marca la ENTRADA como usada. Solo si todavía no lo estaba (si dos empleados validan a la vez, gana uno). */
  async validarEntrada(ticketId: string): Promise<{ exito: boolean, mensaje: string }> {
    const { data, error } = await this.supabase
      .from('tickets')
      .update({ usado: true })
      .eq('id', ticketId)
      .or('usado.is.null,usado.eq.false')
      .select('id');

    if (error) {
      console.error('Error validando entrada:', error);
      return { exito: false, mensaje: 'Error de conexión al validar la entrada.' };
    }
    if (!data || data.length === 0) {
      return { exito: false, mensaje: 'No se pudo validar: la entrada ya fue usada o no tenés permiso para validar.' };
    }
    await this.registrarActividad(`Validó la entrada #${ticketId}`);
    return { exito: true, mensaje: 'Entrada validada. ¡Puede ingresar!' };
  }

  /** Marca el CANDY como entregado. Solo si todavía no lo estaba. */
  async validarCandy(ticketId: string): Promise<{ exito: boolean, mensaje: string }> {
    const { data, error } = await this.supabase
      .from('tickets')
      .update({ candy_entregado: true })
      .eq('id', ticketId)
      .or('candy_entregado.is.null,candy_entregado.eq.false')
      .select('id');

    if (error) {
      console.error('Error validando candy:', error);
      return { exito: false, mensaje: 'Error de conexión al validar el candy.' };
    }
    if (!data || data.length === 0) {
      return { exito: false, mensaje: 'No se pudo validar: el candy ya fue entregado o no tenés permiso para validar.' };
    }
    await this.registrarActividad(`Entregó el candy de la entrada #${ticketId}`);
    return { exito: true, mensaje: 'Candy validado. ¡Puede retirarlo!' };
  }

  async obtenerConfiguracionSala(salaId: number = 1) {
    const { data, error } = await this.supabase
      .from('salas')
      .select('*')
      .eq('id', salaId)
      .single();
    
    if (error) {
      console.error('Error al obtener sala:', error);
      return null;
    }
    return data;
  }

  async actualizarConfiguracionSala(salaId: number, config: any) {
    const { error } = await this.supabase
      .from('salas')
      .update(config)
      .eq('id', salaId);
    
    if (error) {
      console.error('Error actualizando sala:', error);
      return false;
    }
    await this.registrarActividad(`Modificó la distribución de butacas de la Sala ${salaId}`);
    return true;
  }
  


  // GESTIÓN DE FUNCIONES (SUPERVISOR)
  async obtenerTodasLasPeliculas() {
    this.spinner.mostrar();    
    try {
    const { data, error } = await this.supabase.from('peliculas').select('*');
    if (error) {
      console.error('Error al obtener películas:', error);
      return [];
    }
    return data;
    } finally {
      this.spinner.ocultar(); 
    }
  }

  async actualizarFuncionesPelicula(peliculaId: number | string, funcionesActualizadas: any) {
    const { error } = await this.supabase
      .from('peliculas')
      .update({ funciones: funcionesActualizadas })
      .eq('id', peliculaId);
    
    if (error) {
      console.error('Error actualizando funciones:', error);
      return false;
    }
    await this.registrarActividad(`Modificó los horarios/funciones de la película ID: ${peliculaId}`);
    return true;
  }

  async registrarActividad(accion: string) {
    if (!this.usuarioActual) return;
    
    const nombreUsuario = `${this.usuarioActual.nombre} ${this.usuarioActual.apellido}`;

    const { error } = await this.supabase.from('log_actividad').insert([{
      accion: accion,
      usuario: nombreUsuario
    }]);

    if (error) {
      console.error('Error guardando el log de actividad:', error);
    }
  }

  async getLogsActividad() {
    const { data, error } = await this.supabase
      .from('log_actividad')
      .select('*')
      .order('created_at', { ascending: false }); // Trae los más recientes primero
    if (error) return [];
    return data;
  }

  async actualizarDescuentoPreventa(peliculaId: string, porcentaje: number, titulo: string) {
    const { data, error } = await this.supabase.from('peliculas').update({ descuento_preventa: porcentaje }).eq('id', peliculaId).select('id');
    this.verificarGuardado(data, error);
    await this.registrarActividad(`Fijó el descuento de preventa de "${titulo}" en ${porcentaje}%`);
    return true;
  }
  
  async verificarPropuestaPendiente(usuarioId: string) {
    const { data, error } = await this.supabase
      .from('propuestas_peliculas')
      .select('id')
      .eq('usuario_id', usuarioId)
      .eq('estado', 'pendiente');
    if (error) return false;
    return data && data.length > 0;
  }

  async enviarPropuesta(propuesta: any) {
    const { error } = await this.supabase.from('propuestas_peliculas').insert([propuesta]);
    if (error) throw error;
    return true;
  }

  async getPropuestasPendientes() {
    this.spinner.mostrar();
    try {
      const { data, error } = await this.supabase
        .from('propuestas_peliculas')
        .select('*')
        .eq('estado', 'pendiente');
      if (error) return [];
      return data;
    } finally {
      this.spinner.ocultar();
    }
  }

  async actualizarEstadoPropuesta(id: number, estado: 'aceptada' | 'rechazada') {
    const { error } = await this.supabase
      .from('propuestas_peliculas')
      .update({ estado })
      .eq('id', id);
    if (error) throw error;
    await this.registrarActividad(`Marcó una propuesta de película como ${estado}`);
    return true;
  }

  async actualizarRolUsuarioPorEmail(emailBuscado: string, nuevoRol: string) {
    // Buscamos el ID del usuario usando su email
    const { data, error: errorBusqueda } = await this.supabase
      .from('Usuarios')
      .select('id')
      .eq('email', emailBuscado)
      .single();

    if (errorBusqueda || !data) {
      throw new Error('Usuario no encontrado');
    }

    // Actualizamos su rol
    const { error: errorUpdate } = await this.supabase
      .from('Usuarios')
      .update({ rol: nuevoRol })
      .eq('id', data.id);

    if (errorUpdate) throw errorUpdate;
    
    await this.registrarActividad(`Cambió el rol de ${emailBuscado} a ${nuevoRol}`);
    return true;
  }

  async solicitarSuscripcionPush(usuarioId: string) {
    if (!this.swPush.isEnabled) {
      console.warn('El navegador no soporta notificaciones push o el SW está inactivo.');
      return;
    }

    try {
      const sub = await this.swPush.requestSubscription({
        serverPublicKey: environment.VAPID_PUBLIC_KEY
      });

      const subJSON = sub.toJSON();

      await this.supabase.from('suscripciones_push').delete().eq('usuario_id', usuarioId);
      
      const { error } = await this.supabase.from('suscripciones_push').insert([{
        usuario_id: usuarioId,
        endpoint: subJSON.endpoint,
        auth: subJSON.keys?.['auth'],
        p256dh: subJSON.keys?.['p256dh']
      }]);

      if (error) throw error;
    } catch (error) {
      console.error('El usuario denegó los permisos o falló la suscripción:', error);
    }
  }

  async getListaEsperaUsuario(userId: string) {
    const { data: miLista, error } = await this.supabase
      .from('lista_espera')
      .select('*')
      .eq('usuario_id', userId)
      .eq('estado', 'en_espera');

    if (error || !miLista) return [];

    // Calculamos la posición exacta comparando las fechas de registro
    for (let item of miLista) {
      const { count } = await this.supabase
        .from('lista_espera')
        .select('*', { count: 'exact', head: true })
        .eq('pelicula', item.pelicula)
        .eq('dia', item.dia)
        .eq('horario', item.horario)
        .eq('sala', item.sala)
        .eq('estado', 'en_espera')
        .lt('fecha_registro', item.fecha_registro); // Buscamos los que entraron antes

      // Si hay 0 personas antes que yo, soy el 1. Si hay 3, soy el 4.
      item.posicion = (count || 0) + 1; 
    }

    return miLista;
  }

  async getTurnoNotificado(pelicula: string, dia: string, horario: string, sala: string) {
    const { data, error } = await this.supabase
      .from('lista_espera')
      .select('usuario_id')
      .eq('pelicula', pelicula)
      .eq('dia', dia)
      .eq('horario', horario)
      .eq('sala', sala)
      .eq('estado', 'notificado');
    
    if (error || !data) {
      console.error('Error leyendo candados:', error);
      return [];
    }
    // Devolvemos un array limpio solo con los IDs ['uuid-1', 'uuid-2']
    return data.map((turno: any) => turno.usuario_id);
  
  }
}
