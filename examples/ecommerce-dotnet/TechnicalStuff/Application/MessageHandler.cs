namespace MyCompany.ECommerce.TechnicalStuff.Application;

public interface MessageHandler
{
    Task Handle(Message message);
}