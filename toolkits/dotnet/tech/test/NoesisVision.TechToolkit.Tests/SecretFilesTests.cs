using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.Configuration;
using NoesisVision.TechToolkit.Configuration;

namespace NoesisVision.TechToolkit.Tests;

public sealed class SecretFilesTests : IDisposable
{
    private readonly DirectoryInfo _root = Directory.CreateTempSubdirectory("secret-files-");
    private readonly string _secrets;

    public SecretFilesTests() => _secrets = _root.CreateSubdirectory("secrets").FullName;

    public void Dispose() => _root.Delete(recursive: true);

    [Fact]
    public void TheFileNameIsTheKeyAndATrailingNewlineIsNoPartOfTheValue()
    {
        Secret("Shop__ApiKey", "from file\n");

        Assert.Equal("from file", ApiKey());
    }

    [Fact]
    public void ASecretFileOverridesAppsettings()
    {
        File.WriteAllText(Path.Combine(_root.FullName, "appsettings.json"), """{ "Shop": { "ApiKey": "from appsettings" } }""");
        Assert.Equal("from appsettings", ApiKey());

        Secret("Shop__ApiKey", "from file");

        Assert.Equal("from file", ApiKey());
    }

    [Fact]
    public void AnEnvironmentVariableOverridesASecretFile()
    {
        var section = $"Shop{Guid.NewGuid():N}";
        Secret($"{section}__ApiKey", "from file");
        Environment.SetEnvironmentVariable($"{section}__ApiKey", "from environment");
        try
        {
            Assert.Equal("from environment", Configured().Configuration[$"{section}:ApiKey"]);
        }
        finally
        {
            Environment.SetEnvironmentVariable($"{section}__ApiKey", null);
        }
    }

    [Fact]
    public void TheCommandLineOverridesASecretFile()
    {
        Secret("Shop__ApiKey", "from file");

        Assert.Equal("from command line", ApiKey("--Shop:ApiKey=from command line"));
    }

    [Fact]
    public void ARelativeSecretsDirectoryStartsAtTheContentRoot()
    {
        Secret("Shop__ApiKey", "from file");

        Assert.Equal("from file", Builder("secrets").AddConfiguration().Configuration["Shop:ApiKey"]);
    }

    [Fact]
    public void ASecretFileStaysBelowTheEnvironmentWhenVariablesWithAPrefixAreAddedToo()
    {
        var key = $"ApiKey{Guid.NewGuid():N}";
        Secret(key, "from file");
        Environment.SetEnvironmentVariable(key, "from environment");
        try
        {
            var builder = Builder(_secrets);
            builder.Configuration.AddEnvironmentVariables("SHOP_");

            Assert.Equal("from environment", builder.AddConfiguration().Configuration[key]);
        }
        finally
        {
            Environment.SetEnvironmentVariable(key, null);
        }
    }

    [Fact]
    public void ADirectoryAmongTheSecretFilesIsSkipped()
    {
        // Kubernetes puts "..data" next to the files.
        Directory.CreateDirectory(Path.Combine(_secrets, "..data"));
        Secret("Shop__ApiKey", "from file");

        Assert.Equal("from file", ApiKey());
    }

    [Fact]
    public void ASecretsDirectoryThatDoesNotExistIsRefused()
    {
        var missing = Path.Combine(_root.FullName, "not-mounted");

        var refused = Assert.Throws<InvalidOperationException>(() => Builder(missing).AddConfiguration());

        Assert.Equal($"SecretsDirectory is set to '{missing}', which does not exist.", refused.Message);
    }

    [Theory]
    [InlineData("")]
    [InlineData(" ")]
    public void ASecretsDirectoryWithoutANameIsRefused(string configured) =>
        Assert.Throws<InvalidOperationException>(() => Builder(configured).AddConfiguration());

    private void Secret(string name, string value) => File.WriteAllText(Path.Combine(_secrets, name), value);

    private string? ApiKey(params string[] args) => Configured(args).Configuration["Shop:ApiKey"];

    private WebApplicationBuilder Configured(params string[] args) => Builder(_secrets, args).AddConfiguration();

    private WebApplicationBuilder Builder(string secretsDirectory, params string[] args) =>
        WebApplication.CreateBuilder(new WebApplicationOptions
        {
            ContentRootPath = _root.FullName,
            Args = [$"--SecretsDirectory={secretsDirectory}", .. args]
        });
}
