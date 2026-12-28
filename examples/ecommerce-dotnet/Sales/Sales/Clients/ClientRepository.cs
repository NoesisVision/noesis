namespace MyCompany.ECommerce.Sales.Clients;

[Layer("Domain")]
[Repository]
internal interface ClientRepository
{
    Task<ClientStatus> GetStatusFor(ClientId clientId);
}
