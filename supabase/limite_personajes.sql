-- Máximo de 50 personajes por jugador (el juego también lo revisa: MAX_CHARACTERS en client/src/store.ts).
-- Pendiente de aplicar en Supabase: SQL Editor -> pegar y ejecutar.
create or replace function public.limit_characters() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.characters where owner_id = new.owner_id) >= 50 then
    raise exception 'ya tienes 50 personajes (el máximo)';
  end if;
  return new;
end $$;

drop trigger if exists limit_characters on public.characters;
create trigger limit_characters before insert on public.characters
  for each row execute function public.limit_characters();
