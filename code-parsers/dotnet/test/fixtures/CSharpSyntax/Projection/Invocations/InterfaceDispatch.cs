using NoesisVision.Annotations.Logical;

// Calls through an interface: a block interface with block, non-block and explicit
// implementors; a non-block interface; a default member; a member satisfied by a base
// class; overloads that implement two interfaces.
namespace CSharpSyntax.Projection.Invocations;

[DomainService]
public interface BlockInterface
{
    void Contract();
}

[DomainService]
public class BlockImplementorA : BlockInterface
{
    public void Contract() => Reached.ByBlockImplementorA();
}

[DomainService]
public class BlockImplementorB : BlockInterface
{
    public void Contract() => Reached.ByBlockImplementorB();
}

/// <summary>A block whose implementation is explicit, so not public.</summary>
[DomainService]
public class ExplicitBlockImplementor : BlockInterface
{
    void BlockInterface.Contract() => Reached.ByExplicitBlockImplementor();
}

public class NonBlockImplementor : BlockInterface
{
    public void Contract() => Reached.ByNonBlockImplementor();
}

public class ExplicitNonBlockImplementor : BlockInterface
{
    void BlockInterface.Contract() => Reached.ByExplicitNonBlockImplementor();
}

[ApplicationService]
public class CallsThroughBlockInterface(BlockInterface fromPrimaryConstructor)
{
    private readonly BlockInterface _field = fromPrimaryConstructor;

    public void ViaParameter(BlockInterface contract) => contract.Contract();

    public void ViaField() => _field.Contract();

    public void ViaBlockImplementor(BlockImplementorA implementor) => implementor.Contract();

    public void ViaNonBlockImplementor(NonBlockImplementor implementor) => implementor.Contract();

    public void ViaCastToInterface(ExplicitNonBlockImplementor implementor) => ((BlockInterface)implementor).Contract();
}

public interface NonBlockInterface
{
    void Contract();
}

[DomainService]
public class NonBlockInterfaceImplementorA : NonBlockInterface
{
    public void Contract() => Reached.ByNonBlockInterfaceImplementorA();
}

[DomainService]
public class NonBlockInterfaceImplementorB : NonBlockInterface
{
    public void Contract() => Reached.ByNonBlockInterfaceImplementorB();
}

[ApplicationService]
public class CallsThroughNonBlockInterface
{
    public void Via(NonBlockInterface contract) => contract.Contract();
}

[DomainService]
public interface InterfaceWithDefaultMember
{
    void Required();

    void WithDefaultBody() => Required();
}

[DomainService]
public class ImplementsRequiredMemberOnly : InterfaceWithDefaultMember
{
    public void Required() => Reached.ByRequiredMember();
}

[ApplicationService]
public class CallsDefaultMember
{
    public void Via(InterfaceWithDefaultMember contract) => contract.WithDefaultBody();
}

public class NonBlockBaseProvidingMember
{
    public void Provided() => Reached.ByBaseProvidedMember();
}

[DomainService]
public interface ContractSatisfiedByBase
{
    void Provided();
}

/// <summary>The interface member is satisfied by the base class's method.</summary>
[DomainService]
public class SatisfiedByBaseMember : NonBlockBaseProvidingMember, ContractSatisfiedByBase;

[DomainService]
public interface FirstContract
{
    void ApplyOn(ModifierA modifier);
}

[DomainService]
public interface SecondContract
{
    void ApplyOn(ModifierB modifier);
}

/// <summary>Overloads that implement members of two different interfaces.</summary>
[DomainService]
public class ImplementsTwoContracts : FirstContract, SecondContract
{
    public void ApplyOn(ModifierA modifier) => Reached.ByFirstContract();

    public void ApplyOn(ModifierB modifier) => Reached.BySecondContract();
}
