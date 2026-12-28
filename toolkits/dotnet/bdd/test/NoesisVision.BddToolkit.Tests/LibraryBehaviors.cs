namespace NoesisVision.BddToolkit.Tests;

public static class LibraryBehaviors
{
    public static readonly Behavior<LendBook, Loan> LendBook = Bdd.Behavior(Library.LendBook);

    public static readonly Behavior<FindBooks, Found> FindBooks = Bdd.Behavior(Library.FindBooks);

    public static readonly Behavior<FindReader, Found> FindReader = Bdd.Behavior(Library.FindReader);

    public static readonly Behavior<GetLoan, Loan> GetLoan = Bdd.Behavior(Library.GetLoan);

    public static readonly Behavior<GetRules, string> GetRules = Bdd.Behavior(Library.GetRules);

    public static readonly Behavior<GetHours, string> GetHours = Bdd.Behavior(Library.GetHours);

    public static readonly Behavior<BurnBook, Nothing> Burn = Bdd.Behavior(Library.Burn);
}
