namespace NoesisVision.TechToolkit.Persistence.Tests.PostgreSql.Support;

public static class ShopSchema
{
    public const string Sql = """
        create schema shop;

        create table shop.clients (
            id           int     primary key,
            name         text    not null,
            email        text    null,
            referred_by  int     null references shop.clients (id),
            is_vip       boolean not null,
            tags         text[]  not null,
            profile      jsonb   not null,
            joined_on    date    not null
        );

        insert into shop.clients values
            (1, 'Ada',   'ada@shop.test', null, true,  '{gold,early}', '{"city": "London", "address": {"zip": "N1"}, "langs": ["en", "fr"]}', '2025-01-15'),
            (2, 'Bruno', null,            1,    false, '{early}',      '{"city": "Turin", "langs": ["it"]}',                                  '2025-02-20'),
            (3, 'Celia', 'celia@shop.test', 2,  false, '{}',           '{"city": null}',                                                      '2025-03-05');

        create table shop.orders (
            id         int              primary key,
            client_id  int              not null references shop.clients (id),
            status     text             not null,
            total      numeric          null,
            weight     double precision not null,
            placed_on  timestamptz      null,
            version    int              not null
        );

        insert into shop.orders values
            (10, 1, 'placed', 100.00, 1.5, '2026-01-10 08:30:00Z', 1),
            (11, 1, 'placed', 250.50, 2.5, '2026-02-10 09:00:00Z', 3),
            (12, 2, 'paid',    75.25, 0.5, '2026-02-15 10:00:00Z', 2),
            (13, 2, 'draft',  null,   4.0, null,                   1);

        create table shop.order_items (
            order_id  int     not null references shop.orders (id),
            sku       text    not null,
            price     numeric not null,
            quantity  int     not null,
            primary key (order_id, sku)
        );

        insert into shop.order_items values
            (10, 'paper', 10.00, 10),
            (11, 'paper', 10.00, 5),
            (11, 'toner', 100.25, 2),
            (12, 'pen', 25.00, 3);

        create table shop.stock (
            sku       text primary key,
            quantity  int  not null default 7,
            shelf     text null,
            "order"   int  null,
            constraint stock_quantity_is_not_negative check (quantity >= 0)
        );

        create unique index stock_shelf on shop.stock (lower(shelf)) where quantity > 0;

        insert into shop.stock values ('paper', 100, 'A1', 1), ('toner', 5, 'A2', 2), ('pen', 0, null, 3);

        create table shop.defaults (
            id    int  generated always as identity,
            note  text not null default 'none'
        );

        create table shop.deliveries (
            id          int       primary key,
            shipped_at  timestamptz null,
            arrived_at  timestamp null,
            due_on      date      null,
            opens_at    time      null,
            warranty    interval  null,
            travel      interval  null
        );

        insert into shop.deliveries values
            (1, '2026-01-10 08:30:00Z', '2026-01-12 14:00:00', '2026-01-13', '07:30', '2 years', '53:30:00'),
            (2, '2026-02-10 09:00:00Z', '2026-02-11 10:00:00', '2026-02-10', '08:00', '6 months 3 days', '25:00:00'),
            (3, null, null, null, null, null, null);

        create table shop.wide (
            c1 int null,
            c2 int null,
            c3 int null,
            c4 int null,
            c5 int null,
            c6 int null,
            c7 int null,
            c8 int null,
            c9 int null,
            c10 int null,
            c11 int null,
            c12 int null,
            c13 int null,
            c14 int null,
            c15 int null,
            c16 int null,
            c17 int null
        );
        """;
}
