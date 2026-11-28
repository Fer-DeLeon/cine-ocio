import { Component, OnInit, OnDestroy, signal, inject, ChangeDetectorRef } from '@angular/core'; 
import { Location, CommonModule } from '@angular/common';
import { Router , ActivatedRoute } from '@angular/router'; 
import { SupabaseService } from '../../../services/supabase';
import { AlertaService } from '../../../services/alerta.service';

interface Butaca {
  id: string;
  fila: string;
  numero: number;
  tipo: 'normal' | 'vip' | 'accesible';
  estado: 'disponible' | 'ocupada' | 'seleccionada';
}

interface FilaMapa {
  letra: string;
  izquierda: Butaca[];
  centro: Butaca[];
  derecha: Butaca[];
}

@Component({
  selector: 'app-sala-cine',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './sala-cine.component.html',
  styleUrl: './sala-cine.component.css'
})
export class SalaCineComponent implements OnInit, OnDestroy {
  location = inject(Location);
  router = inject(Router);
  supabase = inject(SupabaseService);
  cdr = inject(ChangeDetectorRef);

  route = inject(ActivatedRoute);
  alerta = inject(AlertaService); 
  esPromoCombo = false;

  butacasSeleccionadas = signal<Butaca[]>([]);
  mapaDelCine: FilaMapa[] = [];
  tieneButacaVip = false;

  asientosOcupadosDb: string[] = [];
  suscripcionRealtime: any;

  salaLlena = signal<boolean>(false);

  usuarioActualId: string | null = null;

  turnosBloqueoIds: string[] = [];

  async ngOnInit() {
    // 1. AHORA SÍ: Leemos la URL apenas el usuario entra a la sala
    this.route.queryParams.subscribe(params => {
      if (params['promo'] === 'combo-destacado') {
        this.esPromoCombo = true;
        setTimeout(() => {
          this.alerta.mostrar('Promo Activada: Por favor elegí exactamente 2 butacas.', 'info');
        }, 500); 
      }
    });

    const sesion = await this.supabase.obtenerSesion();
    if (sesion?.user?.id) {
      this.usuarioActualId = sesion.user.id;
    }

    const carritoActual = this.supabase.carrito();
    const pelicula = carritoActual.pelicula?.titulo || '';
    const dia = carritoActual.dia || '';
    const horario = carritoActual.horario || '';
    const sala = carritoActual.sala || 'Sala 1';

    this.asientosOcupadosDb = await this.supabase.getAsientosOcupados(pelicula, dia, horario, sala);

    const turnos = await this.supabase.getTurnoNotificado(pelicula, dia, horario, sala);
    if (turnos && turnos.length > 0) {
      this.turnosBloqueoIds = turnos;
    }

    this.generarMapa();

    const esDeEstaFuncion = (asiento: any) =>
      asiento?.pelicula === pelicula &&
      asiento?.dia === dia &&
      asiento?.horario === horario &&
      asiento?.sala === sala;

    this.suscripcionRealtime = this.supabase.suscribirseAsientosEnVivo(
      // Alguien COMPRÓ butacas de esta función
      (nuevoAsiento) => {
        if (esDeEstaFuncion(nuevoAsiento) && nuevoAsiento.butaca_id) {
          String(nuevoAsiento.butaca_id).split(',').map((b: string) => b.trim())
            .forEach((butaca: string) => this.marcarAsientoComoOcupado(butaca));
        }
      },
      // Alguien CANCELÓ y se liberaron butacas de esta función
      (asientoLiberado) => {
        if (esDeEstaFuncion(asientoLiberado) && asientoLiberado.butaca_id) {
          String(asientoLiberado.butaca_id).split(',').map((b: string) => b.trim())
            .forEach((butaca: string) => this.marcarAsientoComoLibre(butaca));
        }
      }
    );
    this.cdr.detectChanges();
  }

  ngOnDestroy() {

    if (this.suscripcionRealtime) {
      this.supabase.removerSuscripcionRealtime(this.suscripcionRealtime);
    }
  }

  marcarAsientoComoOcupado(butacaId: string) {
    this.asientosOcupadosDb.push(butacaId);

    this.mapaDelCine.forEach(fila => {
      [...fila.izquierda, ...fila.centro, ...fila.derecha].forEach(butaca => {
        if (butaca.id === butacaId) {
          butaca.estado = 'ocupada';
          this.butacasSeleccionadas.update(actuales => actuales.filter(b => b.id !== butaca.id));
        }
      });
    });
    this.recalcularSalaLlena();
    this.cdr.detectChanges();
  }

  marcarAsientoComoLibre(butacaId: string) {
    this.asientosOcupadosDb = this.asientosOcupadosDb.filter(id => id !== butacaId);

    // Si hay alguien de la lista de espera con turno y no soy yo, la butaca sigue bloqueada para mí
    const bloqueadaPorListaEspera = this.turnosBloqueoIds.length > 0 && !this.turnosBloqueoIds.includes(this.usuarioActualId!);
    if (bloqueadaPorListaEspera) return;

    this.mapaDelCine.forEach(fila => {
      [...fila.izquierda, ...fila.centro, ...fila.derecha].forEach(butaca => {
        if (butaca.id === butacaId && butaca.estado === 'ocupada') {
          butaca.estado = 'disponible';
        }
      });
    });
    this.recalcularSalaLlena();
    this.cdr.detectChanges();
  }

  private recalcularSalaLlena() {
    const todas = this.mapaDelCine.flatMap(fila => [...fila.izquierda, ...fila.centro, ...fila.derecha]);
    this.salaLlena.set(todas.length > 0 && todas.every(b => b.estado === 'ocupada'));
  }

  generarMapa() {
    // Las filas J y K se reemplazaron por UNA sola fila para personas con discapacidad (la J),
    // con 2 - 10 - 2 butacas más grandes que ocupan el mismo espacio que las dos filas originales.
    const letras = 'ABCDEFGHIJLMNOPQRST'.split('');
    let numeroButacaGlobal = 1;
    let totalButacas = 0;
    let butacasOcupadas = 0;

    this.mapaDelCine = letras.map(letra => {
      let cantIzq = 4, cantCentro = 20, cantDer = 4;
      let tipoButaca: 'normal' | 'vip' | 'accesible' = 'normal';

      if (letra === 'J') {
        cantIzq = 2; cantCentro = 10; cantDer = 2; tipoButaca = 'accesible';
      }
      if (letra === 'R' || letra === 'S' || letra === 'T') {
        tipoButaca = 'vip';
      }

      const generarBloque = (cantidad: number) => {
        const bloque = [];
        for (let i = 0; i < cantidad; i++) {
          const idAsiento = `${letra}${numeroButacaGlobal}`;
          let estaOcupada = this.asientosOcupadosDb.includes(idAsiento);
          
          // Si la butaca está libre, PERO hay usuarios notificados, Y yo NO soy uno de ellos -> la veo ocupada.
          if (!estaOcupada && this.turnosBloqueoIds.length > 0 && !this.turnosBloqueoIds.includes(this.usuarioActualId!)) {
            estaOcupada = true;
          }

          totalButacas++;
          if (estaOcupada) butacasOcupadas++;

          bloque.push({
            id: idAsiento,
            fila: letra,
            numero: numeroButacaGlobal++,
            tipo: tipoButaca,
            estado: estaOcupada ? 'ocupada' : 'disponible' 
          } as Butaca);
        }
        return bloque;
      };

      const fila = {
        letra,
        izquierda: generarBloque(cantIzq),
        centro: generarBloque(cantCentro),
        derecha: generarBloque(cantDer)
      };

      numeroButacaGlobal = 1; 
      return fila;
    });

    // Verificamos si la sala se llenó
    this.salaLlena.set(totalButacas > 0 && butacasOcupadas === totalButacas);
  }

  async anotarseListaEspera() {
    const sesion = await this.supabase.obtenerSesion();
    if (!sesion?.user?.id) {
      this.alerta.mostrar('Debés iniciar sesión para anotarte en la lista de espera.', 'error');
      return;
    }

    const carritoActual = this.supabase.carrito();
    
    try {
      const { error } = await this.supabase.Sup.from('lista_espera').insert({
        usuario_id: sesion.user.id,
        pelicula: carritoActual.pelicula?.titulo,
        dia: carritoActual.dia,
        horario: carritoActual.horario,
        sala: carritoActual.sala
      });

      if (error) throw error;
      
      this.alerta.mostrar('¡Te anotaste en la lista de espera! Podés ver tu posición en tu perfil.', 'exito');
      this.router.navigate(['/perfil']);
    } catch (error) {
      this.alerta.mostrar('Hubo un error al anotarte en la lista.', 'error');
    }
  }

  continuarCompra() {
    const seleccionadas = this.butacasSeleccionadas();

    // Validaciones de la Promo Combo
    if (this.esPromoCombo) {
      // Tienen que ser exactamente 2
      if (seleccionadas.length !== 2) {
        this.alerta.mostrar('Para el Combo Destacado tenés que elegir exactamente 2 butacas.', 'error');
        return;
      }
      
      // Tienen que ser exclusivamente butacas "normales"
      const sonTodasNormales = seleccionadas.every(b => b.tipo === 'normal');
      if (!sonTodasNormales) {
        this.alerta.mostrar('Las butacas para esta promoción deben ser clásicas/normales (no VIP ni Accesibles).', 'error');
        return;
      }
    }
    
    // Procesamiento de los datos si todo está correcto
    if (seleccionadas.length > 0) {
      const cantidadComunes = seleccionadas.filter(b => b.tipo === 'normal').length;
      const cantidadVip = seleccionadas.filter(b => b.tipo === 'vip').length;
      const cantidadDisca = seleccionadas.filter(b => b.tipo === 'accesible').length;
      const asientosIds = seleccionadas.map(b => b.id);

      this.supabase.carrito.update(estadoActual => {
        let nuevoEstado = {
          ...estadoActual,
          entradasComunes: cantidadComunes,
          precioComun: this.supabase.precioComun(), 
          entradasVip: cantidadVip,
          precioVip: this.supabase.precioVip(), 
          entradasDisca: cantidadDisca,
          precioDisca: this.supabase.precioDisca(),
          asientosSeleccionados: asientosIds 
        };

        if (this.esPromoCombo) {
          // Precio fijo configurado por el admin (tabla configuraciones). Incluye las 2 entradas + candy.
          const precioCombo = this.supabase.precioComboDestacado();
          nuevoEstado.candy = [{
            id: 'combo_destacado_1',
            nombre: 'Combo Destacado (2 entradas + Pochoclos + Bebida)',
            cantidad: 1,
            precio: precioCombo,
            puntos: precioCombo * 2   // misma regla que usa el admin para las entradas (precio x 2)
          }];
        }
        return nuevoEstado;
      });

      // rutas
      if (this.esPromoCombo) {
        this.router.navigate(['/resumen']).then(exito => {
          if (!exito) {
            console.error("ERROR DE RUTA");
          }
        }); 
      } else {
        this.router.navigate(['/candy-bar']); 
      }
    }
  }

  volver() {
    this.location.back();
  }

  // Sirve para agotar una función de un clic y probar la lista de espera.
  get esAdministrador(): boolean {
    return this.supabase.rolDelUsuario === 'admin';
  }

  get todasSeleccionadas(): boolean {
    const libres = this.mapaDelCine.flatMap(fila => [...fila.izquierda, ...fila.centro, ...fila.derecha])
      .filter(b => b.estado !== 'ocupada');
    return libres.length > 0 && libres.every(b => b.estado === 'seleccionada');
  }

  seleccionarTodasLasButacas() {
    if (!this.esAdministrador) return;

    const todas = this.mapaDelCine.flatMap(fila => [...fila.izquierda, ...fila.centro, ...fila.derecha]);

    if (this.todasSeleccionadas) {
      // Si ya estaban todas, el botón las deselecciona
      todas.filter(b => b.estado === 'seleccionada').forEach(b => b.estado = 'disponible');
      this.butacasSeleccionadas.set([]);
    } else {
      todas.filter(b => b.estado === 'disponible').forEach(b => b.estado = 'seleccionada');
      this.butacasSeleccionadas.set(todas.filter(b => b.estado === 'seleccionada'));
    }

    this.tieneButacaVip = this.butacasSeleccionadas().some(b => b.tipo === 'vip');
    this.cdr.detectChanges();
  }

  toggleButaca(butaca: Butaca) {
    if (butaca.estado === 'ocupada') return;

    if (butaca.estado === 'disponible') {
      butaca.estado = 'seleccionada';
      this.butacasSeleccionadas.update(actuales => [...actuales, butaca]);
    } else {
      butaca.estado = 'disponible';
      this.butacasSeleccionadas.update(actuales => actuales.filter(b => b.id !== butaca.id));
    }

    this.tieneButacaVip = this.butacasSeleccionadas().some(b => b.tipo === 'vip');
  }
}
