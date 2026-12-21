using Npgsql;
using NoesisVision.TechToolkit.Persistence.Transactions;

namespace NoesisVision.TechToolkit.Persistence.Tests;

public sealed class StatementPreparationTests
{
    [Fact]
    public void Without_a_setting_in_the_connection_string_every_statement_of_the_application_can_stay_prepared()
    {
        const string configured = "Host=db";
        var connection = new NpgsqlConnectionStringBuilder(configured);

        DI.SetAutoPrepareDefaults(connection, configured);

        Assert.Equal((DI.DefaultMaxAutoPrepare, 2), (connection.MaxAutoPrepare, connection.AutoPrepareMinUsages));
    }

    [Theory]
    [InlineData("Host=db;Max Auto Prepare=0;Auto Prepare Min Usages=5")]
    [InlineData("Host=db;MaxAutoPrepare=0;AutoPrepareMinUsages=5")]
    [InlineData("host=db;max auto prepare=0;AUTO PREPARE MIN USAGES=5")]
    public void The_connection_string_decides_when_it_says_anything(string connectionString)
    {
        var connection = new NpgsqlConnectionStringBuilder(connectionString);

        DI.SetAutoPrepareDefaults(connection, connectionString);

        Assert.Equal((0, 5), (connection.MaxAutoPrepare, connection.AutoPrepareMinUsages));
    }
}
