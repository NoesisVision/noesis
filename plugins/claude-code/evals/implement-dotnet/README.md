# Design documents to try `implement-dotnet` on

Eight changes to `examples/ecommerce-dotnet`, each with a design document. The
skill was tuned on the training set, then tried on the test and control sets.

| Design               | Set      | What it tries                                                      |
| -------------------- | -------- | ------------------------------------------------------------------ |
| `cancel-order`       | training | a new state of an aggregate, reactions in another module           |
| `order-search`       | training | a query over many rows, input limits, an order of results          |
| `coupons`            | training | a new module in Sales, unique codes, two redemptions at one time   |
| `returns`            | test     | a new root module with its own projects, a manual process          |
| `quantity-discounts` | test     | removing a feature, changed prices, rules of shared calculations   |
| `payment-deadline`   | test     | passing time, a job, reactions to events                           |
| `loyalty`            | control  | a new root module that handles the events of another one           |
| `reorder`            | control  | new state in stored rows, one name in two modules, malformed input |

`ecommerce-dotnet.model.json` is the scan of the example before any change, as
it is in commit `01b379c6`. When the example changes, scan it again, replace the
model and check that the designs still fit it.

To run one:

1. Copy `examples/ecommerce-dotnet` to a folder outside the repository. In the
   copy, put the model in `.noesis/graph/system-models/` and the content of the
   design's folder in `.noesis/graph/`. Commit it to a new git repository.
2. Let an agent implement the design there with the skill, and end with a list
   of everything in the skill that was unclear, wrong or missing.
3. Read the transcript too: what the agent read outside the design, the scripts
   it wrote itself, and the generated code it changed.

Fix causes, not cases: a change for one design has to hold for the other seven.
