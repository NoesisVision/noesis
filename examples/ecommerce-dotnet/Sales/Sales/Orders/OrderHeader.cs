using MyCompany.ECommerce.Sales.Clients;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit;
using NoesisVision.TechToolkit.Domain;

namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Domain")]
[Entity]
public partial class OrderHeader : RootEntity<OrderId, OrderHeader.StateChanged>
{
    public ClientId ClientId { get; }
    private InvoicingDetails? _invoicingDetails;
    private readonly List<OrderNote> _notes;
    public IReadOnlyList<OrderNote> Notes => _notes;

    private OrderHeader(OrderId id, ClientId clientId, InvoicingDetails? invoicingDetails, IEnumerable<OrderNote> notes)
        : base(id)
    {
        ClientId = clientId;
        _invoicingDetails = invoicingDetails;
        _notes = [.. notes];
    }

    public static OrderHeader New(OrderId id, ClientId clientId, InvoicingDetails? invoicingDetails)
    {
        var header = new OrderHeader(id, clientId, invoicingDetails, notes: []);
        header.Record(new Created(id, clientId, invoicingDetails));
        return header;
    }

    public static OrderHeader RestoreFrom(
        OrderId id,
        ClientId clientId,
        InvoicingDetails? invoicingDetails,
        IEnumerable<OrderNote> notes) =>
        new(id, clientId, invoicingDetails, notes);

    public InvoicingDetails? InvoicingDetails
    {
        get => _invoicingDetails;
        set
        {
            if (_invoicingDetails == value) return;
            _invoicingDetails = value;
            Record(new InvoicingDetailsChanged(value));
        }
    }

    public NoteAdded AddNote(Guid authorId, string text, DateTime now)
    {
        var note = new OrderNote(OrderNoteId.New(), Id, authorId, now, modifiedOn: null, text);
        _notes.Add(note);
        var noteAdded = new NoteAdded(note.Id, authorId, text, now);
        Record(noteAdded);
        return noteAdded;
    }

    public NoteEdited EditNote(OrderNoteId noteId, string text, DateTime now)
    {
        NoteBy(noteId).Edit(text, now);
        var noteEdited = new NoteEdited(noteId, text, now);
        Record(noteEdited);
        return noteEdited;
    }

    public NoteRemoved RemoveNote(OrderNoteId noteId)
    {
        _notes.Remove(NoteBy(noteId));
        var noteRemoved = new NoteRemoved(noteId);
        Record(noteRemoved);
        return noteRemoved;
    }

    private OrderNote NoteBy(OrderNoteId noteId) =>
        _notes.SingleOrDefault(note => note.Id == noteId) ??
        throw new DomainError("The order has no such note.");
}
