-- The tables of SqlOrderRepository. All times are in UTC.

create table orders (
    id              uuid        primary key,
    max_total_cost  numeric     not null,
    currency        text        not null,
    placed_on       timestamptz null,
    version         int         not null
);

create table order_items (
    order_id              uuid        not null references orders (id),
    product_id            uuid        not null,
    unit                  text        not null,
    amount                int         not null,
    agreed_price          numeric     null,
    agreed_currency       text        null,
    agreement_expires_on  timestamptz null,
    primary key (order_id, product_id, unit)
);

create table order_headers (
    id             uuid primary key,
    client_id      uuid not null,
    sales_channel  text not null,
    tax_id         text null,
    invoiced_name  text null,
    version        int  not null
);

create table order_notes (
    order_id     uuid        not null references order_headers (id),
    id           uuid        not null,
    author_id    uuid        not null,
    added_on     timestamptz not null,
    modified_on  timestamptz null,
    text         text        not null,
    primary key (order_id, id)
);
