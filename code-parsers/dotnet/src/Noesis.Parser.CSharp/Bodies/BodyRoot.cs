using Microsoft.CodeAnalysis;

namespace Noesis.Parser.CSharp.Bodies;

internal sealed record BodyRoot(ISymbol Owner, IOperation Operation);