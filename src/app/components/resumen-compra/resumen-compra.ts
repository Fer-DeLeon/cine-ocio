import { Component, inject, computed, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { SupabaseService } from '../../../services/supabase';
import { AlertaService } from '../../../services/alerta.service';
import { QRCodeComponent } from 'angularx-qrcode';
import html2pdf from 'html2pdf.js';

@Component({
  selector: 'app-resumen-compra',
  standalone: true,
  imports: [CommonModule, RouterModule, QRCodeComponent],
  templateUrl: './resumen-compra.html',
  styleUrl: './resumen-compra.css'
})
export class ResumenCompraComponent implements OnInit {
  supabase = inject(SupabaseService);
  router = inject(Router);
  alerta = inject(AlertaService);

  carrito = this.supabase.carrito;
  
  usuarioLogueadoId = signal<string | null>(null);
  esPrimeraCompra = signal<boolean>(false);
  edadUsuario = signal<number>(0);
  
  puntosUsuario = signal<number>(0);
  creditoUsuario = signal<number>(0);
  usarBilletera = signal<boolean>(false);
  creditoAUsarInput = signal<number>(0);
  
  itemsCanjeados = signal<any[]>([]);
  ticketGeneradoId = signal<string | null>(null);
  procesandoCompra = signal<boolean>(false);

  // ===================== PRECIOS Y DESCUENTOS =====================
  // Orden de aplicación:
  //   1) Precio de lista de cada butaca (común / VIP / accesible)
  //   2) Preventa: porcentaje configurado por película, se aplica a CADA tipo de butaca
  //   3) Combo destacado: las entradas quedan incluidas en el precio fijo del combo
  //   4) Cupones (1ra compra y mayores de X años): sobre lo que realmente se paga por las entradas
  //   5) Canjes de puntos y crédito: al final, sobre el total

  // 1) Subtotales a precio de lista
  subtotalComunes = computed(() => this.carrito().entradasComunes * this.carrito().precioComun);
  subtotalVip = computed(() => this.carrito().entradasVip * this.carrito().precioVip);
  subtotalDisca = computed(() => (this.carrito().entradasDisca || 0) * (this.carrito().precioDisca || 0));
  subtotalEntradas = computed(() => this.subtotalComunes() + this.subtotalVip() + this.subtotalDisca());

  esCombo = computed(() => this.carrito().candy.some(c => c.id === 'combo_destacado_1'));

  // 2) Preventa
  enPreventa = computed(() => {
    const peli = this.carrito().pelicula;
    if (!peli?.fecha_estreno) return false;
    const fechaEstreno = new Date(peli.fecha_estreno + 'T00:00:00');
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    return fechaEstreno > hoy;
  });

  porcentajePreventa = computed(() => {
    if (!this.enPreventa() || this.esCombo()) return 0;   // el combo ya tiene precio fijo
    const pct = Number(this.carrito().pelicula?.descuento_preventa) || 0;
    return Math.min(Math.max(pct, 0), 100);
  });

  descuentoPreventa = computed(() => Math.round(this.subtotalEntradas() * this.porcentajePreventa() / 100));

  // 3) Combo destacado: las entradas no se cobran aparte (están dentro del precio del combo)
  descuentoComboDestacado = computed(() => this.esCombo() ? this.subtotalEntradas() : 0);

  // Lo que efectivamente se cobra por las entradas antes de cupones
  totalEntradasSinCupones = computed(() =>
    Math.max(this.subtotalEntradas() - this.descuentoPreventa() - this.descuentoComboDestacado(), 0)
  );

  // 4) Cupones: se calculan sobre lo que realmente se paga por las entradas
  descuento = computed(() => {
    if (!this.esPrimeraCompra()) return 0;
    return Math.round(this.totalEntradasSinCupones() * this.supabase.descuentoGlobal() / 100);
  });

  descuentoPorEdad = computed(() => {
    if (this.edadUsuario() >= this.supabase.edadMinima() && this.supabase.descuentoEdad() > 0) {
      return Math.round(this.totalEntradasSinCupones() * this.supabase.descuentoEdad() / 100);
    }
    return 0;
  });

  // Total de entradas con TODOS los descuentos aplicados (nunca negativo)
  totalEntradas = computed(() =>
    Math.max(this.totalEntradasSinCupones() - this.descuento() - this.descuentoPorEdad(), 0)
  );

  totalCandy = computed(() => this.carrito().candy.reduce((total, p) => total + (p.precio * p.cantidad), 0));
  totalGeneral = computed(() => this.totalEntradas() + this.totalCandy());

  // Precio real de UNA entrada de cada tipo (con preventa y cupones), para que el canje
  // de puntos descuente exactamente lo que esa entrada cuesta en esta compra.
  private precioRealEntrada(precioLista: number): number {
    const conPreventa = precioLista * (1 - this.porcentajePreventa() / 100);
    const base = this.totalEntradasSinCupones();
    const factorCupones = base > 0 ? this.totalEntradas() / base : 0;
    return Math.round(conPreventa * factorCupones);
  }

  opcionesCanje = computed(() => {
    const opciones = [];
    const puedeCanjearEntradas = !this.esCombo();   // en el combo las entradas ya están incluidas
    if (puedeCanjearEntradas && this.carrito().entradasComunes > 0) {
      opciones.push({
        id: 'e_comun',
        nombre: '1 Entrada Común',
        puntos: this.supabase.obtenerPuntosDeEntrada('comun'),
        descuentoPesos: this.precioRealEntrada(this.carrito().precioComun)
      });
    }
    if (puedeCanjearEntradas && this.carrito().entradasVip > 0) {
      opciones.push({
        id: 'e_vip',
        nombre: '1 Entrada VIP',
        puntos: this.supabase.obtenerPuntosDeEntrada('vip'),
        descuentoPesos: this.precioRealEntrada(this.carrito().precioVip)
      });
    }
    if (puedeCanjearEntradas && this.carrito().entradasDisca > 0) {
      opciones.push({
        id: 'e_disca',
        nombre: '1 Entrada Discapacitado',
        puntos: this.supabase.obtenerPuntosDeEntrada('disca'),
        descuentoPesos: this.precioRealEntrada(this.carrito().precioDisca)
      });
    }
    this.carrito().candy.forEach(item => {
       opciones.push({ 
         id: `c_${item.id}`, 
         nombre: `1 ${item.nombre}`, 
         puntos: item.puntos || 150, 
         descuentoPesos: item.precio 
       });
    });
    return opciones;
  });

  puntosUsadosTotal = computed(() => this.itemsCanjeados().reduce((total, item) => total + item.puntos, 0));
  descuentoPorPuntos = computed(() => this.itemsCanjeados().reduce((total, item) => total + item.descuentoPesos, 0));

  creditoAplicado = computed(() => {
    let aplicar = this.creditoAUsarInput();
    if (aplicar > this.creditoUsuario()) aplicar = this.creditoUsuario(); 
    if (aplicar < 0) aplicar = 0;
    
    const restanteAPagar = this.totalGeneral() - this.descuentoPorPuntos();
    if (aplicar > restanteAPagar) aplicar = restanteAPagar;
    return aplicar;
  });

  totalAPagarFinal = computed(() => {
    let total = this.totalGeneral() - this.descuentoPorPuntos() - this.creditoAplicado();
    return total > 0 ? total : 0;
  });

  seleccionarCanje(event: any) {
    const idSeleccionado = event.target.value;
    if (!idSeleccionado) return;

    const opcion = this.opcionesCanje().find(o => o.id === idSeleccionado);
    if (!opcion) return;

    const yaExiste = this.itemsCanjeados().find(i => i.id === opcion.id);
    if (yaExiste) {
      this.alerta.mostrar("Ya agregaste este beneficio. Si tenés más de este producto, pronto dejaremos agregar cantidades.", "info");
      event.target.value = ""; 
      return;
    }

    if ((this.puntosUsadosTotal() + opcion.puntos) > this.puntosUsuario()) {
      this.alerta.mostrar("No tenés puntos suficientes para agregar este canje.", "error");
      event.target.value = ""; 
      return;
    }

    this.itemsCanjeados.update(items => [...items, opcion]);
    event.target.value = ""; 
  }

  removerCanje(id: string) {
    this.itemsCanjeados.update(items => items.filter(item => item.id !== id));
  }

  actualizarCredito(event: any) {
    const valor = Number(event.target.value) || 0;
    this.creditoAUsarInput.set(valor);
  }

  cancelarCompra() {
    this.supabase.carrito.set({
      pelicula: null, dia: '', formato: '', idioma: '', horario: '', sala: 'Sala 1',
      entradasComunes: 0, precioComun: 0, entradasVip: 0, precioVip: 0, entradasDisca: 0, precioDisca: 0, candy: [], esPreventa: false, asientosSeleccionados: []
    });
    this.router.navigate(['/home']);
  }

  descargarPDF() {
    const elementoParaConvertir = document.querySelector('.ticket-imprimible') as HTMLElement;
    if (!elementoParaConvertir) return;

    const opcionesPdf: any = {
      margin: 10,
      filename: `Entrada_${this.carrito().pelicula.titulo}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    html2pdf().set(opcionesPdf).from(elementoParaConvertir).save().then(() => {
      this.alerta.mostrar('¡Compra finalizada! Tu entrada se descargó en PDF.', 'exito');
    });
  }

  async ngOnInit() {
    await this.supabase.cargarConfiguraciones(); 
    
    const sesion = await this.supabase.obtenerSesion();
    if (sesion?.user?.id) {
      this.usuarioLogueadoId.set(sesion.user.id);
      
      const primera = await this.supabase.verificarPrimeraCompra(sesion.user.id);
      this.esPrimeraCompra.set(primera);

      const perfil = await this.supabase.getPerfilUsuario(sesion.user.id);
      if (perfil) {
        this.puntosUsuario.set(perfil.puntos || 0);
        this.creditoUsuario.set(perfil.credito || 0);

        if (perfil.fecha_nacimiento) {
          const hoy = new Date();
          const fechaNac = new Date(perfil.fecha_nacimiento);
          let edad = hoy.getFullYear() - fechaNac.getFullYear();
          const mes = hoy.getMonth() - fechaNac.getMonth();
          if (mes < 0 || (mes === 0 && hoy.getDate() < fechaNac.getDate())) {
            edad--;
          }
          this.edadUsuario.set(edad); 
        }
      }
    }
  }

  async finalizarCompra() {

    const carritoGuardado = this.carrito();
    if (!carritoGuardado.pelicula || !carritoGuardado.dia || !carritoGuardado.horario || !carritoGuardado.asientosSeleccionados || carritoGuardado.asientosSeleccionados.length === 0) {
      this.alerta.mostrar('La sesión de compra expiró o los datos están incompletos. Por favor, iniciá el proceso nuevamente.', 'error');
      this.router.navigate(['/home']);
      return;
    }
    const pelicula = carritoGuardado.pelicula;
    
   if (pelicula && (pelicula.restriccion_edad === '+13' || pelicula.restriccion_edad === '+18')) {
      const edadAviso = pelicula.restriccion_edad.replace('+', ''); 
      const confirmacion = await this.alerta.confirmar(`Esta película es apta para mayores de ${edadAviso} años. En caso de ser menor de esa edad, no podrás ingresar sin un adulto. ¿Deseás continuar con la compra?`);
      
      if (!confirmacion) {
        return; 
      }
    }
    this.procesandoCompra.set(true);

    const funcion = {
      pelicula: carritoGuardado.pelicula.titulo,
      dia: carritoGuardado.dia,
      horario: carritoGuardado.horario,
      sala: carritoGuardado.sala || 'Sala 1'
    };
    const butacas = carritoGuardado.asientosSeleccionados;

    // PASO 1: Reservar las butacas ANTES de crear el ticket.
    // La base tiene una restricción UNIQUE por (función + butaca): si otra persona
    // compró alguna de estas butacas un instante antes, el insert falla con el código 23505
    // y no se cobra nada.
    try {
      await this.supabase.ocuparAsientos(funcion, butacas);
    } catch (error: any) {
      this.procesandoCompra.set(false);
      if (error?.code === '23505') {
        this.alerta.mostrar('Una o más de las butacas que elegiste acaban de ser compradas por otra persona. Por favor, elegí otras.', 'error');
        this.router.navigate(['/sala-cine']);
      } else {
        console.error('Error al reservar las butacas:', error);
        this.alerta.mostrar('No se pudieron reservar las butacas. Intentá nuevamente.', 'error');
      }
      return;
    }

    // PASO 2: Con las butacas ya aseguradas, creamos el ticket.
    const datosBD = {
      pelicula: funcion.pelicula,
      total: this.totalAPagarFinal(),
      usado: false,
      estado: 'activo',
      usuario_id: this.usuarioLogueadoId(),
      fecha_funcion: funcion.dia,
      horario: funcion.horario,
      candy: carritoGuardado.candy,
      sala: funcion.sala,
      butacas: butacas.join(', ')
    };

    const idGenerado = await this.supabase.generarTicketBd(datosBD);

    // Si el ticket falla, devolvemos las butacas para no dejarlas ocupadas sin dueño.
    if (!idGenerado) {
      await this.supabase.liberarAsientos(funcion, butacas);
      this.alerta.mostrar('Hubo un error al procesar el pago.', 'error');
      this.procesandoCompra.set(false);
      return;
    }

    // PASO 3: Si venía de la lista de espera, marcamos su turno como usado.
    try {
      await this.supabase.Sup.from('lista_espera')
        .update({ estado: 'comprado' })
        .eq('usuario_id', this.usuarioLogueadoId())
        .eq('pelicula', funcion.pelicula)
        .eq('dia', funcion.dia)
        .eq('horario', funcion.horario)
        .eq('sala', funcion.sala)
        .eq('estado', 'notificado');
    } catch (error) {
      console.error('Error actualizando la lista de espera:', error);
    }

    this.ticketGeneradoId.set(idGenerado);
    if (this.usuarioLogueadoId()) {
      const uid = this.usuarioLogueadoId()!;
      const puntosGastados = this.puntosUsadosTotal();
      const creditoGastado = this.creditoAplicado();
      
      if (puntosGastados > 0 || creditoGastado > 0) {
        await this.supabase.descontarSaldos(uid, puntosGastados, creditoGastado);
      }

      if (this.itemsCanjeados().length > 0) {
        for (let item of this.itemsCanjeados()) {
          await this.supabase.registrarHistorialPuntos(uid, 'canjeado', item.puntos, `Canje por ${item.nombre}`);
        }
      }

      const totalPagadoEnPesos = this.totalAPagarFinal();
      if (totalPagadoEnPesos > 0) {
        await this.supabase.sumarPuntosUsuario(uid, totalPagadoEnPesos);
        await this.supabase.registrarHistorialPuntos(uid, 'ganado', totalPagadoEnPesos, `Suma por compra de entradas (${datosBD.pelicula})`);
      }
    }
    this.procesandoCompra.set(false);
  }
}