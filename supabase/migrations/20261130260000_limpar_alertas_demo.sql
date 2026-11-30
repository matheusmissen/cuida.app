-- Cuida: limpeza automática de alertas SÓ da conta de demonstração dos jurados (jurados@example.com).
-- Sem celular conectado, cada remédio vencido da "Dona Maria" vira um alerta; durante a avaliação eles
-- se acumulariam no painel. Este agendamento (a cada hora, no minuto 7) resolve os alertas dessa conta
-- que estão abertos há mais de 2 horas, como se o responsável tivesse marcado "Já falei com ela".
-- Não toca em nenhuma outra conta nem paciente.
-- Registro do agendamento que já está ativo no banco hospedado (criado lá direto); cron.schedule com o
-- mesmo nome só atualiza o agendamento, então aplicar de novo não duplica nada.

do $$
begin
  if not exists (select 1 from pg_namespace where nspname = 'cron') then
    raise notice 'pg_cron indisponível: agendamento limpar-alertas-demo não criado';
    return;
  end if;
  perform cron.schedule('limpar-alertas-demo', '7 * * * *', $job$
update public.alertas a
   set resolucao = 'familia', visto_em = now(), acao_em = now(), visto_por = c.usuario_id
  from public.cuidadores c
  join auth.users u on u.id = c.usuario_id
 where u.email = 'jurados@example.com'
   and c.papel = 'principal'
   and a.paciente_id = c.paciente_id
   and a.resolucao is null
   and a.criado_em < now() - interval '2 hours';
$job$);
end;
$$;
