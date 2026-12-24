alter table public.profiles add column theme text
  check (theme in ('rc-claro', 'rc-oscuro', 'claro', 'oscuro', 'auto'));
grant update (theme) on public.profiles to authenticated;
