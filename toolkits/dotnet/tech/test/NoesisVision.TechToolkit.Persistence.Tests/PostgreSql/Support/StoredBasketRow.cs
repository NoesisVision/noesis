using NoesisVision.TechToolkit.Persistence.PostgreSql;

namespace NoesisVision.TechToolkit.Persistence.Tests.PostgreSql.Support;

[Table("baskets")]
public sealed partial record StoredBasketRow(Guid Id, string Owner, int Version);
