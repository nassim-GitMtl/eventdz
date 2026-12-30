begin;
insert into public.organizer_subscription_plans(name,slug,price_monthly,max_events_per_month,has_featured_placement,commission_rate,features)
values ('Gratuit','free',0,2,false,0,array['2 sorties par mois']),
('Pro','pro',2500,null,true,0,array['Sorties illimitées','2 mises à la une']),
('Agence','agency',6000,null,true,0,array['Sorties illimitées','5 mises à la une'])
on conflict(slug) do update set name=excluded.name,price_monthly=excluded.price_monthly,
price_yearly=0,max_events_per_month=excluded.max_events_per_month,commission_rate=0,
can_publish_directly=false,features=excluded.features,has_featured_placement=excluded.has_featured_placement;

create table if not exists public.billing_orders(
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users on delete cascade,
 product text not null check(product in ('trial','pro','agency','credit')),
 amount integer not null, reference text, state text not null default 'pending',
 created_at timestamptz not null default now(), starts_at timestamptz, ends_at timestamptz,
 reviewed_by uuid, reviewed_at timestamptz
);
create unique index if not exists paid_reference on public.billing_orders(lower(reference)) where state='approved';
create table if not exists public.placements(
 id uuid primary key default gen_random_uuid(), order_id uuid not null references public.billing_orders on delete cascade,
 event_id uuid not null, ends_at timestamptz not null
);
create table if not exists public.publications(
 event_id uuid primary key, owner_id uuid not null, month_start date not null
);
create index if not exists publications_owner on public.publications(owner_id,month_start);
create index if not exists orders_owner on public.billing_orders(owner_id);
create index if not exists placements_order on public.placements(order_id);
alter table public.billing_orders enable row level security;
alter table public.placements enable row level security;
alter table public.publications enable row level security;
revoke all on public.billing_orders,public.placements,public.publications from public, anon,authenticated;

create or replace function public.check_publication() returns trigger language plpgsql security definer set search_path='' as $$
declare m date:=date_trunc('month',now() at time zone 'Africa/Algiers')::date;
begin
 if new.status not in ('pending_approval','published') or exists(select from public.publications where event_id=new.id) then return new; end if;
 if tg_op='UPDATE' and old.status in ('published','full','closed','pending_approval') then return new; end if;
 perform pg_advisory_xact_lock(hashtextextended(new.organizer_id::text,0));
 if (select count(*) from public.publications where owner_id=new.organizer_id and month_start=m)>=2
 and not exists(select from public.billing_orders where owner_id=new.organizer_id and starts_at<=now() and ends_at>now() and state='approved')
 then raise exception 'Limite gratuite de 2 sorties atteinte. Consultez Abonnement dans votre tableau de bord.'; end if;
 insert into public.publications values(new.id,new.organizer_id,m);
 return new;
end $$;
drop trigger if exists billing_publication on public.events;
create trigger billing_publication after insert or update of status on public.events for each row execute function public.check_publication();

create or replace function public.featured_ids() returns setof uuid language sql stable security definer set search_path='' as $$
 select distinct e.id from public.events e join public.placements p on p.event_id=e.id
 where p.ends_at>now() and e.is_public and e.status='published' and e.end_date>now()
$$;
grant execute on function public.featured_ids() to anon,authenticated;

create or replace function public.billing(action text default 'read', item text default '', ref text default '', target uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid();
 o public.billing_orders;
 plan public.billing_orders;
 credits int;
 finish timestamptz;
begin
 if u is null or not public.is_organizer_or_admin() then raise exception 'Accès refusé'; end if;
 if action in ('queue','approve','reject') then
  if not public.is_admin() then raise exception 'Accès refusé'; end if;
  if action<>'queue' then
   select * into strict o from public.billing_orders where id=target and state='pending' for update;
   if o.owner_id=u then raise exception 'Validation par un autre administrateur requise'; end if;
   perform pg_advisory_xact_lock(hashtextextended(o.owner_id::text,0));
   if action='approve' and o.product<>'credit' then
    select greatest(now(),max(ends_at)) into o.starts_at from public.billing_orders where owner_id=o.owner_id and state='approved';
    o.ends_at:=o.starts_at+interval '1 month';
   end if;
   update public.billing_orders set state=case when action='approve' then 'approved' else 'rejected' end,
    starts_at=o.starts_at,ends_at=o.ends_at,reviewed_by=u,reviewed_at=now() where id=target;
  end if;
  return jsonb_build_object('orders',(select jsonb_agg(q order by q.created_at) from
   (select b.*,p.full_name from public.billing_orders b join public.profiles p on p.user_id=b.owner_id where b.state='pending') q));
 end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,0));
 if action='trial' then
  if exists(select from public.billing_orders where owner_id=u and product<>'credit' and state='approved') then raise exception 'Essai déjà utilisé'; end if;
  insert into public.billing_orders(owner_id,product,amount,state,starts_at,ends_at) values(u,'trial',0,'approved',now(),now()+interval '30 days');
 elsif action='buy' then
  if item not in ('pro','agency','credit') or ref is null or btrim(ref) !~ '^[a-zA-Z0-9_-]{4,64}$' then raise exception 'Référence ou offre invalide'; end if;
  if exists(select from public.billing_orders where owner_id=u and state='pending') then raise exception 'Paiement déjà en attente'; end if;
  insert into public.billing_orders(owner_id,product,amount,reference) values(u,item,case item when 'pro' then 2500 when 'agency' then 6000 else 1000 end,btrim(ref));
 end if;
 select * into plan from public.billing_orders where owner_id=u and state='approved' and starts_at<=now() and ends_at>now();
 select (case plan.product when 'agency' then 5 when 'trial' then 2 when 'pro' then 2 else 0 end)-count(*) into credits from public.placements where order_id=plan.id;
 if action='feature' then
  select least(e.end_date,now()+interval '7 days') into finish from public.events e
   where e.id=target and e.organizer_id=u and e.is_public and e.status='published' and not e.is_featured and e.end_date>now();
  if finish is null or exists(select from public.placements where event_id=target and ends_at>now()) then raise exception 'Sortie indisponible ou déjà à la une'; end if;
  if credits>0 then o:=plan; credits:=credits-1;
  else
   select * into o from public.billing_orders b where owner_id=u and product='credit' and state='approved' and not exists(select from public.placements where order_id=b.id) limit 1;
   if o.id is null then raise exception 'Aucun crédit disponible'; end if;
  end if;
  insert into public.placements(order_id,event_id,ends_at) values(o.id,target,finish);
 end if;
 return jsonb_build_object('plan',plan.product,'expires',plan.ends_at,'included',credits,
 'used',(select count(*) from public.publications where owner_id=u and month_start=date_trunc('month',now() at time zone 'Africa/Algiers')::date),
 'extra',(select count(*) from public.billing_orders b where owner_id=u and product='credit' and state='approved' and not exists(select from public.placements where order_id=b.id)),
 'orders',(select jsonb_agg(b order by created_at desc) from public.billing_orders b where owner_id=u),
 'active',(select jsonb_object_agg(event_id,p.ends_at) from public.placements p join public.billing_orders b on b.id=p.order_id where b.owner_id=u and p.ends_at>now()));
end $$;
revoke execute on function public.billing from public,anon;
grant execute on function public.billing to authenticated;
commit;
