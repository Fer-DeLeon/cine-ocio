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

  async actualizarDescuentoGlobal(nuevoDescuento: number) {
    const { error } = await this.supabase.from('configuraciones').update({ descuento_primera_compra: nuevoDescuento }).eq('id', 1);
    if (error) throw error;
    await this.registrarActividad(`Cambió el descuento de 1ra compra a ${nuevoDescuento}%`);
    this.descuentoGlobal.set(nuevoDescuento);
  }

  async actualizarDescuentoEdad(porcentaje: number, edad: number) {
    const { error } = await this.supabase.from('configuraciones').update({ descuento_edad: porcentaje, edad_minima: edad }).eq('id', 1);
    if (error) throw error;
    await this.registrarActividad(`Cambió el descuento por edad a ${porcentaje}% para mayores de ${edad}`);
    this.descuentoEdad.set(porcentaje);
    this.edadMinima.set(edad);
  }

  async actualizarPreciosEntradas(datos: any) {
    const { error } = await this.supabase.from('configuraciones').update(datos).eq('id', 1);
    if (error) throw error;
    await this.registrarActividad(`Actualizó los precios generales de las entradas`);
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
    if (error) throw error;
    await this.registrarActividad(`Agregó un nuevo producto al Candy: ${producto.nombre}`);
    return true;
  }

  async actualizarProductoCandy(id: number, producto: any) {
    const { error } = await this.supabase.from('productos_candy').update(producto).eq('id', id);
    if (error) throw error;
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

    // ---> NUEVO: LIBERAR LAS BUTACAS (COINCIDENCIA EXACTA) <---
    const { data: butacasBorradas, error: errorBorrar } = await this.supabase.from('asientos_ocupados')
      .delete()
      .eq('pelicula', ticketDb.pelicula)
      .eq('dia', ticketDb.fecha_funcion)
      .eq('horario', ticketDb.horario)
      .eq('sala', ticketDb.sala)
      .eq('butaca_id', ticketDb.butacas)
      .select();

    if (errorBorrar) {
      console.error('Error de Supabase al borrar butacas:', errorBorrar);
    } else if (!butacasBorradas || butacasBorradas.length === 0) {
      console.warn('Alerta: Supabase no borró nada. Revisar permisos RLS en la tabla.');
    } else {
      console.log('¡Butacas liberadas con éxito!', butacasBorradas);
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

  async ocuparAsientos(asientos: any[]) {
    const { error } = await this.supabase.from('asientos_ocupados').insert(asientos);
    if (error) throw error;
    return true;
  }

  suscribirseAsientosEnVivo(callback: (nuevoAsiento: any) => void) {
    return this.supabase
      .channel('cambios-asientos')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'asientos_ocupados' },
        (payload) => {
          callback(payload.new);
        }
      )
      .subscribe();
  }

  removerSuscripcionRealtime(canal: any) {
    if (this.supabase) {
      this.supabase.removeChannel(canal);
    }
  }

  async validarTicket(ticketId: string): Promise<{ exito: boolean, mensaje: string, ticket?: any }> {
    try {
      const { data: ticket, error: errorBusqueda } = await this.supabase
        .from('tickets')
        .select('*')
        .eq('id', ticketId)
        .single();

      if (errorBusqueda || !ticket) {
        return { exito: false, mensaje: 'Entrada no encontrada o código inválido.' };
      }

      if (ticket.estado === 'cancelado') {
        return { exito: false, mensaje: 'Esta entrada fue CANCELADA y se devolvió el dinero.' };
      }

      if (ticket.usado === true) {
        return { exito: false, mensaje: '¡ALERTA! Esta entrada YA FUE USADA anteriormente.' };
      }

      const { error: errorUpdate } = await this.supabase
        .from('tickets')
        .update({ usado: true })
        .eq('id', ticketId);

      if (errorUpdate) throw errorUpdate;
      await this.registrarActividad(`Validó el QR de la entrada #${ticketId}`);

      return { exito: true, mensaje: 'Entrada validada correctamente. ¡Puede ingresar!', ticket: ticket };
    } catch (error) {
      console.error('Error validando ticket:', error);
      return { exito: false, mensaje: 'Error de conexión al validar.' };
    }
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

  async actualizarPrecioPreventa(peliculaId: string, precio: number) {
    const { error } = await this.supabase.from('peliculas').update({ precio_preventa: precio }).eq('id', peliculaId);
    if (error) throw error;
    await this.registrarActividad(`Fijó el precio de preventa a $${precio} para una película`);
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
