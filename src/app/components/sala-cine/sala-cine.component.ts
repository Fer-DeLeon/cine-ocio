import { Component, OnInit, OnDestroy, signal, inject, ChangeDetectorRef } from '@angular/core'; 
import { Location, CommonModule } from '@angular/common';
import { Router } from '@angular/router'; 
import { SupabaseService } from '../../../services/supabase';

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
  butacasSeleccionadas = signal<Butaca[]>([]);
  mapaDelCine: FilaMapa[] = [];
  tieneButacaVip = false;
  location = inject(Location);
  router = inject(Router);
  supabase = inject(SupabaseService);
  cdr = inject(ChangeDetectorRef);
  asientosOcupadosDb: string[] = [];
  suscripcionRealtime: any;

  async ngOnInit() {
    const carritoActual = this.supabase.carrito();
    const pelicula = carritoActual.pelicula?.titulo || '';
    const dia = carritoActual.dia || '';
    const horario = carritoActual.horario || '';
    const sala = carritoActual.sala || 'Sala 1';

    this.asientosOcupadosDb = await this.supabase.getAsientosOcupados(pelicula, dia, horario, sala);
    this.generarMapa();

    this.suscripcionRealtime = this.supabase.suscribirseAsientosEnVivo((nuevoAsiento) => {
      if (
        nuevoAsiento.pelicula === pelicula &&
        nuevoAsiento.dia === dia &&
        nuevoAsiento.horario === horario &&
        nuevoAsiento.sala === sala
      ) {
        const butacasCompradas = nuevoAsiento.butaca_id.split(',').map((b: string) => b.trim());
        
        butacasCompradas.forEach((butacaIndividual: string) => {
          this.marcarAsientoComoOcupado(butacaIndividual);
        });
      }
    });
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
    this.cdr.detectChanges(); 
  }

  generarMapa() {
    const letras = 'ABCDEFGHIJKLMNOPQRST'.split('');
    let numeroButacaGlobal = 1;

    this.mapaDelCine = letras.map(letra => {
      let cantIzq = 4, cantCentro = 20, cantDer = 4;
      let tipoButaca: 'normal' | 'vip' | 'accesible' = 'normal';

      if (letra === 'J' || letra === 'K') {
        cantIzq = 2;
        cantCentro = 10;
        cantDer = 2;
        tipoButaca = 'accesible';
      }
      
      if (letra === 'R' || letra === 'S' || letra === 'T') {
        tipoButaca = 'vip';
      }

      const generarBloque = (cantidad: number) => {
        const bloque = [];
        for (let i = 0; i < cantidad; i++) {
          const idAsiento = `${letra}${numeroButacaGlobal}`;
          
          bloque.push({
            id: idAsiento,
            fila: letra,
            numero: numeroButacaGlobal++,
            tipo: tipoButaca,
            estado: this.asientosOcupadosDb.includes(idAsiento) ? 'ocupada' : 'disponible' 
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

  continuarCompra() {
    const seleccionadas = this.butacasSeleccionadas();
    
    if (seleccionadas.length > 0) {

      const cantidadComunes = seleccionadas.filter(b => b.tipo === 'normal').length;
      const cantidadVip = seleccionadas.filter(b => b.tipo === 'vip').length;
      const cantidadDisca = seleccionadas.filter(b => b.tipo === 'accesible').length;

      const asientosIds = seleccionadas.map(b => b.id);

      this.supabase.carrito.update(estadoActual => ({
        ...estadoActual,
        entradasComunes: cantidadComunes,
        precioComun: this.supabase.precioComun(), 
        
        entradasVip: cantidadVip,
        precioVip: this.supabase.precioVip(), 
        
        entradasDisca: cantidadDisca,
        precioDisca: this.supabase.precioDisca(),
        
        asientosSeleccionados: asientosIds 
      }));
      
      this.router.navigate(['/candy-bar']);
    }
  }

  volver() {
    this.location.back();
  }
}
