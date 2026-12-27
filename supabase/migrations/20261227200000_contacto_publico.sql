-- La dirección es pública (confirmado el 27/12/2026): ya no espera a que se confirme el turno.
grant select (address, maps_url) on public.business_settings to luzu_publico;

create or replace function public.appointment_by_token(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('reference', t.reference, 'reason', t.reason, 'status', t.status,
    'starts', lower(t.during), 'ends', upper(t.during), 'model_id', p.model_id, 'storage_gb', p.storage_gb, 'sku', p.sku,
    'address', b.address, 'locality', b.locality, 'maps_url', b.maps_url)
  from public.appointments t cross join public.business_settings b left join public.products p on p.id = t.product_id
  where t.token = p_token;
$$;

-- Mismos datos que content/business.json. Se editan en Configuración; lo que ya esté cargado no se pisa.
update public.business_settings set
  whatsapp = coalesce(whatsapp, '5491130977922'),
  address = coalesce(address, 'Dr. Ignacio Arieta 2195'),
  area = 'San Justo, Zona Oeste',
  locality = coalesce(locality, 'San Justo'),
  maps_url = coalesce(maps_url, 'https://www.google.com/maps/search/?api=1&query=Dr.%20Ignacio%20Arieta%202195%2C%20San%20Justo%2C%20Buenos%20Aires'),
  hours = coalesce(hours, '[{"days":"Lunes a viernes","time":"10 a 18"},{"days":"Sábados","time":"10 a 13"},{"days":"Domingos","time":"cerrado"}]');
