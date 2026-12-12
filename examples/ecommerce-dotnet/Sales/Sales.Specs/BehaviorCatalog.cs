using BddToolkit;

// Behaviors are generated from the building blocks of the referenced assemblies as extension
// members of types a spec can name: Order.Behaviors.ConfirmPrices for a building block, and
// WholesaleOrderingModule.PlaceWholesaleOrder for an application service, on the class of its
// module. A type alias shortens the module: using Wholesale = ...WholesaleOrderingModule.
// The generated files are under obj/Generated.
[assembly: BehaviorCatalog]
