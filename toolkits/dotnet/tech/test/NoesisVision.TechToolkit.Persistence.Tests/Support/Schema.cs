namespace NoesisVision.TechToolkit.Persistence.Tests.Support;

public static class Schema
{
    public const string Sql = """
        create table customers (
            id       uuid primary key,
            name     text not null,
            email    text null,
            version  int  not null
        );

        create table documents (
            id       uuid primary key,
            title    text not null,
            version  int  not null
        );

        create table sections (
            document_id  uuid not null references documents (id) on delete cascade,
            number       int  not null,
            heading      text not null,
            primary key (document_id, number)
        );

        create table paragraphs (
            document_id     uuid not null,
            section_number  int  not null,
            number          int  not null,
            text            text not null,
            primary key (document_id, section_number, number),
            foreign key (document_id, section_number) references sections (document_id, number) on delete cascade
        );

        create table baskets (
            id       uuid primary key,
            owner    text not null,
            version  int  not null
        );

        create table basket_items (
            basket_id  uuid not null references baskets (id) on delete cascade,
            sku        text not null,
            quantity   int  not null,
            shelf      text null,
            primary key (basket_id, sku)
        );
        """;
}
