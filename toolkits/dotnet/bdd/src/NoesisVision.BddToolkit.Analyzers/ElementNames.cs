using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit.Analyzers;

[DomainService]
internal static class ElementNames
{
    /// <summary>
    /// A name of the system model: never empty, never padded with whitespace, without '.' and '|'.
    /// Whitespace is what the scan's <c>\s</c> matches: <see cref="char.IsWhiteSpace(char)"/> and the byte order mark.
    /// </summary>
    public static bool IsValid(string name) =>
        name.Length > 0 && !IsSpace(name[0]) && !IsSpace(name[name.Length - 1])
        && name.IndexOf('.') < 0 && name.IndexOf('|') < 0;

    private static bool IsSpace(char each) => char.IsWhiteSpace(each) || each == '﻿';
}
