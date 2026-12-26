-- =====================================================================
-- Cine Ocio: funciones de PostgreSQL (Supabase)
-- =====================================================================

-- ---------------------------------------------------------------------
-- suspender_funcion_y_reembolsar
-- Suspende una función de cine en una sola transacción: la registra como
-- cancelada, libera las butacas, cancela los tickets y devuelve a cada
-- comprador el importe como crédito y los puntos canjeados. Si algún paso
-- falla, no se aplica ningún cambio.
-- La llama la Edge Function "cancelar-funcion", que antes verifica que
-- el usuario tenga el permiso 'salas'.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.suspender_funcion_y_reembolsar(p_pelicula_id integer, p_pelicula_titulo text, p_dia text, p_horario text, p_sala text)
 RETURNS TABLE(usuario_afectado uuid)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  -- a) Registrar la función como cancelada (para que no se pueda volver a comprar)
  insert into public.funciones_canceladas (pelicula_id, fecha, horario, sala)
  values (p_pelicula_id, p_dia, p_horario, p_sala);

  -- b) Liberar todas las butacas de esa función
  delete from public.asientos_ocupados
  where pelicula = p_pelicula_titulo
    and dia      = p_dia
    and horario  = p_horario
    and sala     = p_sala;

  -- c) Cancelar los tickets y devolver todo, agrupado por usuario (un usuario puede tener varios tickets)
  return query
  with cancelados as (
    update public.tickets t
       set estado = 'cancelado'
     where t.pelicula      = p_pelicula_titulo
       and t.fecha_funcion = p_dia
       and t.horario       = p_horario
       and t.sala          = p_sala
       and t.estado       <> 'cancelado'
    returning t.usuario_id,
              coalesce(t.total, 0)         as pagado,
              coalesce(t.credito_usado, 0) as credito_usado,
              coalesce(t.puntos_usados, 0) as puntos_usados
  ),
  por_usuario as (
    select c.usuario_id,
           sum(c.pagado + c.credito_usado) as credito_a_devolver,
           sum(c.puntos_usados)            as puntos_a_devolver,
           sum(c.pagado)                   as puntos_a_restar
      from cancelados c
     where c.usuario_id is not null          -- las compras anónimas no tienen billetera
     group by c.usuario_id
  ),
  actualizados as (
    update public."Usuarios" u
       set credito = coalesce(u.credito, 0) + p.credito_a_devolver,
           puntos  = greatest(coalesce(u.puntos, 0) + p.puntos_a_devolver - p.puntos_a_restar, 0)
      from por_usuario p
     where u.id = p.usuario_id
    returning u.id
  ),
  historial_devueltos as (   -- queda registrado en "Historial de puntos" del perfil
    insert into public.historial_puntos (usuario_id, tipo, cantidad, descripcion)
    select p.usuario_id, 'ganado', p.puntos_a_devolver, 'Devolución de puntos canjeados (función suspendida: ' || p_pelicula_titulo || ')'
      from por_usuario p where p.puntos_a_devolver > 0
  ),
  historial_restados as (
    insert into public.historial_puntos (usuario_id, tipo, cantidad, descripcion)
    select p.usuario_id, 'canjeado', p.puntos_a_restar, 'Se descuentan los puntos ganados (función suspendida: ' || p_pelicula_titulo || ')'
      from por_usuario p where p.puntos_a_restar > 0
  )
  select a.id from actualizados a;
end;
$function$;

-- Solo el servidor (la Edge Function, con la service role key) puede ejecutarla.
-- Sin estas líneas, Supabase permite llamarla desde el navegador con la clave pública.
REVOKE EXECUTE ON FUNCTION public.suspender_funcion_y_reembolsar(integer, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.suspender_funcion_y_reembolsar(integer, text, text, text, text) TO service_role;
