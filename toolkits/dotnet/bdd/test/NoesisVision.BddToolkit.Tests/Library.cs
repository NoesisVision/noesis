using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit;
using NoesisVision.TechToolkit.Application;

namespace NoesisVision.BddToolkit.Tests;

[ApplicationService]
public static class Library
{
    public static UseCase<LendBook, Loan> LendBook() => command => command.Title switch
    {
        "lent" => throw new BookLent(),
        "lost" => throw new BookLost("Nobody knows where it is."),
        "damaged" => throw new BookDamaged(pages: 3, by: "Ann"),
        _ => Task.FromResult(new Loan(command.Title, command.Deposit))
    };

    public static UseCase<FindBooks, Found> FindBooks() => query => Task.FromResult(
        new Found($"{query.Shelf}|{query.Coin}|{string.Join(",", query.Years)}|{query.Title ?? "none"}"));

    public static UseCase<FindReader, Found> FindReader() => query => Task.FromResult(new Found(query.Name));

    public static UseCase<GetLoan, Loan> GetLoan() => query => Task.FromResult(new Loan($"{query.LoanId}", Coin.Gold));

    public static UseCase<GetRules, string> GetRules() => _ => Task.FromResult("Silence.");

    public static UseCase<GetHours, string> GetHours() => _ => Task.FromResult("Always.");

    public static UseCase<BurnBook, Nothing> Burn() => _ => Task.FromResult(new Nothing());
}

public sealed record LendBook(string Title, Coin Deposit);

public sealed record Loan(string Title, Coin Deposit);

public sealed record FindBooks(string Shelf, Coin? Coin, int[] Years, string? Title);

public sealed record Found(string Text);

public sealed record FindReader(string Name);

public sealed record GetLoan(int LoanId);

public sealed record GetRules;

public sealed record GetHours;

public sealed record BurnBook;

public sealed class BookLent() : OperationRefusedError("The book is lent.", code: "book-lent");

public sealed class BookLost(string message) : OperationRefusedError(message, code: "book-lost");

public sealed class BookDamaged(int pages, string by) : OperationRefusedError($"{pages} pages by {by}.", code: "book-damaged");
