using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.Transactions;

[TechnicalService]
public static class UnitOfWorkExtensions
{
    extension(UnitOfWork unitOfWork)
    {
        public Task Execute(Func<Task> work) =>
            unitOfWork.Execute(async () => { await work(); return true; });
    }
}
