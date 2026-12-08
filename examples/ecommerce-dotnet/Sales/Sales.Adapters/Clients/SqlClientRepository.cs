using MyCompany.ECommerce.Sales.Clients;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Adapters.Clients;

[OutAdapter]
[ConnectsTo("SalesDB")]
public class SqlClientRepository : ClientRepository
{
    public Task<ClientStatus> GetStatusFor(ClientId clientId) => throw new NotImplementedException();
}
