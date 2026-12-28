using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.SalesChannels;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit;
using NoesisVision.TechToolkit.Domain;

namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Domain")]
[Entity]
public partial class OrderHeader : RootEntity<OrderId, OrderHeader.StateChanged>
{
    public ClientId ClientId { get; private set; }
    public SalesChannel SalesChannel { get; private set; }
    private InvoicingDetails? _invoicingDetails;
    public InvoicingDetails? InvoicingDetails
    {
        get => _invoicingDetails;
        set
        {
            if (_invoicingDetails == value)
                return;

            Record(new InvoicingDetailsChanged(value));
        }
    }

    private readonly List<OrderNote> _notes = [];
    public IReadOnlyList<OrderNote> Notes => _notes;

    private OrderHeader(OrderId id) : base(id) { }

    public static OrderHeader New(OrderId id, ClientId clientId, SalesChannel salesChannel, InvoicingDetails? invoicingDetails)
    {
        var header = new OrderHeader(id);
        header.Record(new Created(id, clientId, salesChannel, invoicingDetails));
        return header;
    }

    public static OrderHeader RestoreFrom(
        OrderId id,
        ClientId clientId,
        SalesChannel salesChannel,
        InvoicingDetails? invoicingDetails,
        IEnumerable<OrderNote> notes)
    {
        var header = new OrderHeader(id)
        {
            ClientId = clientId,
            SalesChannel = salesChannel,
            _invoicingDetails = invoicingDetails
        };
        header._notes.AddRange(notes);
        return header;
    }

    public static OrderHeader RestoreFrom(OrderId id, IEnumerable<StateChanged> stateChanges)
    {
        var header = new OrderHeader(id);
        header.Replay(stateChanges);
        return header;
    }

    protected override void Apply(StateChanged stateChange)
    {
        switch (stateChange)
        {
            case Created created:
                ClientId = created.ClientId;
                SalesChannel = created.SalesChannel;
                _invoicingDetails = created.InvoicingDetails;
                break;
            case InvoicingDetailsChanged changed: _invoicingDetails = changed.InvoicingDetails; break;
            case NoteAdded added: _notes.Add(NoteOf(added)); break;
            case NoteEdited edited: NoteBy(edited.NoteId).Edit(edited.Text, edited.ModifiedOn); break;
            case NoteRemoved removed: _notes.Remove(NoteBy(removed.NoteId)); break;
            default: throw new DesignError($"{stateChange} is not applied to an order header.");
        }
    }

    private OrderNote NoteOf(NoteAdded added) => new(
        added.NoteId,
        Id,
        added.AuthorId,
        added.AddedOn,
        modifiedOn: null,
        added.Text);

    public NoteAdded AddNote(Guid authorId, string text, DateTime now)
    {
        var noteAdded = new NoteAdded(OrderNoteId.New(), authorId, text, now);
        Record(noteAdded);
        return noteAdded;
    }

    public NoteEdited EditNote(OrderNoteId noteId, string text, DateTime now)
    {
        var noteEdited = new NoteEdited(NoteBy(noteId).Id, text, now);
        Record(noteEdited);
        return noteEdited;
    }

    public NoteRemoved RemoveNote(OrderNoteId noteId)
    {
        var noteRemoved = new NoteRemoved(NoteBy(noteId).Id);
        Record(noteRemoved);
        return noteRemoved;
    }

    private OrderNote NoteBy(OrderNoteId noteId) =>
        _notes.SingleOrDefault(note => note.Id == noteId) ??
        throw new DomainError("The order has no such note.");
}
