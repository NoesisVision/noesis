namespace CSharpSyntax.Projection.Behaviors;

/// <summary>A delegate of the scan that a behavior returns.</summary>
public delegate bool Verdict<in TValue>(TValue value);
