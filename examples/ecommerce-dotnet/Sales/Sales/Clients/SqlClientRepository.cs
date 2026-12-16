using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Clients;

[Layer("Adapters")]
[OutAdapter]
[ConnectsTo("SalesDB")]
public class SqlClientRepository : ClientRepository
{
    public Task<ClientStatus> GetStatusFor(ClientId clientId) => throw new NotImplementedException();
}
