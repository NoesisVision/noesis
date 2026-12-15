using System.IO.Compression;
using System.Text;
using Noesis.Parser.Model;

namespace Noesis.Parser.CSharp.Caching;

internal sealed class ModelCache(string? directory, ParseLog log)
{
    public const int RingSize = 3;
    private const string EntrySuffix = ".code-model.json.gz";

    public bool Enabled => directory is not null;

    public CodeModelFile? TryRead(string artifact, string key)
    {
        if (directory is null) return null;
        var path = EntryPath(artifact, key);
        if (!File.Exists(path)) return null;
        try
        {
            using var file = File.OpenRead(path);
            using var inflated = new GZipStream(file, CompressionMode.Decompress);
            using var reader = new StreamReader(inflated, Encoding.UTF8);
            var model = CodeModelJson.Deserialize<CodeModelFile>(reader.ReadToEnd());
            File.SetLastWriteTimeUtc(path, DateTime.UtcNow);
            return model;
        }
        catch (Exception exception) when (exception is IOException or UnauthorizedAccessException or System.Text.Json.JsonException)
        {
            log.Warn($"Cache entry {path} is unreadable and is dropped: {exception.Message}");
            TryDelete(path);
            return null;
        }
    }

    public void Write(string artifact, string key, CodeModelFile model)
    {
        if (directory is null) return;
        var path = EntryPath(artifact, key);
        var artifactDirectory = Path.GetDirectoryName(path)!;
        Directory.CreateDirectory(artifactDirectory);
        var temp = $"{path}.{Guid.NewGuid():N}.tmp";
        try
        {
            using (var file = File.Create(temp))
            using (var deflated = new GZipStream(file, CompressionLevel.Optimal))
            using (var writer = new StreamWriter(deflated, new UTF8Encoding(false)))
                writer.Write(CodeModelJson.Serialize(model));
            File.Move(temp, path, overwrite: true);
        }
        finally
        {
            TryDelete(temp);
        }
        Evict(artifactDirectory);
    }

    public void Sweep(IReadOnlySet<string> keep)
    {
        if (directory is null || !Directory.Exists(directory)) return;
        foreach (var artifactDirectory in Directory.EnumerateDirectories(directory))
        {
            if (keep.Contains(Path.GetFileName(artifactDirectory))) continue;
            try
            {
                Directory.Delete(artifactDirectory, recursive: true);
            }
            catch (Exception exception) when (exception is IOException or UnauthorizedAccessException)
            {
                log.Detail($"Cache directory {artifactDirectory} could not be removed: {exception.Message}");
            }
        }
    }

    private static void Evict(string artifactDirectory)
    {
        var entries = new DirectoryInfo(artifactDirectory)
            .EnumerateFiles($"*{EntrySuffix}")
            .OrderByDescending(entry => entry.LastWriteTimeUtc)
            .ThenBy(entry => entry.Name, StringComparer.Ordinal)
            .Skip(RingSize);
        foreach (var entry in entries) TryDelete(entry.FullName);
    }

    private string EntryPath(string artifact, string key) => Path.Combine(directory!, artifact, key + EntrySuffix);

    private static void TryDelete(string path)
    {
        try
        {
            File.Delete(path);
        }
        catch (Exception exception) when (exception is IOException or UnauthorizedAccessException)
        {
        }
    }
}
