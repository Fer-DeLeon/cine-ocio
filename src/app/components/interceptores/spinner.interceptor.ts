import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { SpinnerService } from '../../../services/spinner.service'; // Ajustá la ruta
import { finalize } from 'rxjs/operators';

export const spinnerInterceptor: HttpInterceptorFn = (req, next) => {
  const spinnerService = inject(SpinnerService);
  
  // 1. Cuando la petición SALE hacia internet se prende el GIF
  spinnerService.mostrar();

  // 2. Cuando finaliza la peticion lo apagamos
  return next(req).pipe(
    finalize(() => spinnerService.ocultar())
  );
};