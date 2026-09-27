import { Component, OnInit, signal, inject } from '@angular/core'; 
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router'; 
import { SupabaseService } from '../../../services/supabase'; // NUEVO: Importamos el servicio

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
export class SalaCineComponent implements OnInit {
  butacasSeleccionadas = signal<Butaca[]>([]);
  mapaDelCine: FilaMapa[] = [];
  tieneButacaVip = false;
  
  router = inject(Router);
  supabase = inject(SupabaseService); // NUEVO: Inyectamos la caja fuerte global

  ngOnInit() {
    this.generarMapa();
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
          bloque.push({
            id: `${letra}${numeroButacaGlobal}`,
            fila: letra,
            numero: numeroButacaGlobal++,
            tipo: tipoButaca,
            estado: Math.random() > 0.85 ? 'ocupada' : 'disponible' 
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
      console.log('Avanzando con butacas:', seleccionadas);

      // NUEVO: Calculamos cuántas son normales/accesibles y cuántas VIP
      const cantidadComunes = seleccionadas.filter(b => b.tipo === 'normal' || b.tipo === 'accesible').length;
      const cantidadVip = seleccionadas.filter(b => b.tipo === 'vip').length;

      // NUEVO: Guardamos esto en el carrito global
      this.supabase.carrito.update(estadoActual => ({
        ...estadoActual,
        entradasComunes: cantidadComunes,
        entradasVip: cantidadVip
      }));
      
      // Ejecutamos la navegación hacia el candy-bar
      this.router.navigate(['/candy-bar']);
    }
  }
}
